import { assignPhrasesToSlotCount } from './text-replacements';

/**
 * Découpe un texte de paroles en phrases / lignes affichables.
 * Une phrase = un bloc synchronisé.
 */
export function splitLyricsIntoPhrases(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [];
  }

  const byNewline = normalized
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (byNewline.length > 1) {
    return byNewline.flatMap((line) => splitLongLine(line));
  }

  const bySentence = normalized
    .split(/(?<=[.!?…])\s+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (bySentence.length > 1) {
    return bySentence.flatMap((line) => splitLongLine(line));
  }

  const byClause = normalized
    .split(/\s*[;—–]\s+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (byClause.length > 1) {
    return byClause.flatMap((line) => splitLongLine(line));
  }

  return splitLongLine(normalized);
}

/** Coupe les lignes trop longues en paquets de ~8 mots (rap / ASR dense). */
function splitLongLine(line: string): string[] {
  const words = line.split(/\s+/).filter(Boolean);
  if (words.length <= 10) {
    return words.length === 0 ? [] : [line];
  }
  const phrases: string[] = [];
  const chunk = 8;
  for (let i = 0; i < words.length; i += chunk) {
    phrases.push(words.slice(i, i + chunk).join(' '));
  }
  return phrases;
}

export function formatLyricsFullText(text: string): string {
  return splitLyricsIntoPhrases(text).join('\n');
}

export type TimedPhrase = {
  index: number;
  start: number;
  end: number;
  text: string;
};

/** Détecte un mega-bloc (ex. 0:00→0:25 avec tout le texte). */
export function isCollapsedSegments(
  segments: Array<{ text: string }>,
  phraseCount: number,
): boolean {
  if (phraseCount <= 1) {
    return false;
  }
  if (segments.length === 0) {
    return true;
  }
  if (segments.length === 1 && phraseCount > 1) {
    return true;
  }
  const avgWords =
    segments.reduce(
      (sum, segment) =>
        sum + segment.text.split(/\s+/).filter(Boolean).length,
      0,
    ) / segments.length;
  return (
    segments.length <= 2 &&
    avgWords >= 25 &&
    phraseCount >= segments.length * 3
  );
}

/**
 * Une phrase = un bloc temporel.
 * Si la timeline d’origine a le même nombre de créneaux, on la réutilise ;
 * sinon on découpe [t0, t1] proportionnellement (répare les mega-blocs).
 */
export function alignPhrasesToTimeline(
  phrases: string[],
  segments: Array<{ start: number; end: number }>,
  fallbackDurationSeconds?: number | null,
): TimedPhrase[] {
  if (phrases.length === 0) {
    return [];
  }

  if (segments.length === phrases.length && segments.length > 1) {
    return phrases.map((text, index) => ({
      index,
      start: segments[index]!.start,
      end: Math.max(segments[index]!.end, segments[index]!.start + 0.05),
      text,
    }));
  }

  const t0 = segments[0]?.start ?? 0;
  const t1 =
    segments[segments.length - 1]?.end ??
    (fallbackDurationSeconds && fallbackDurationSeconds > 0
      ? fallbackDurationSeconds
      : Math.max(phrases.length * 2, 1));
  const span = Math.max(t1 - t0, 0.05 * phrases.length);
  const totalChars = phrases.reduce(
    (sum, phrase) => sum + Math.max(phrase.length, 1),
    0,
  );

  let cursor = 0;
  return phrases.map((text, index) => {
    const weight = Math.max(text.length, 1) / totalChars;
    const start = t0 + cursor * span;
    cursor += weight;
    const end = t0 + cursor * span;
    return {
      index,
      start,
      end: Math.max(end, start + 0.05),
      text,
    };
  });
}

export function buildSegmentPlan(input: {
  segments: Array<{ id: string; start: number; end: number; text: string }>;
  proposedFullText: string;
  replacedSegmentTexts?: string[];
  durationSeconds?: number | null;
}): {
  fullText: string;
  mode: 'inplace' | 'rebuild';
  updates: Array<{ id: string; text: string }>;
  rebuilt: TimedPhrase[];
} {
  const sourceTexts =
    input.replacedSegmentTexts ?? input.segments.map((segment) => segment.text);
  const fromSegments = formatLyricsFullText(sourceTexts.join('\n'));
  const fromProposed = formatLyricsFullText(input.proposedFullText);
  // Prefer proposed formatting when it has at least as many phrases
  const phrasesProposed = splitLyricsIntoPhrases(fromProposed);
  const phrasesFromSeg = splitLyricsIntoPhrases(fromSegments);
  const phrases =
    phrasesProposed.length >= phrasesFromSeg.length
      ? phrasesProposed
      : phrasesFromSeg;
  const fullText = phrases.join('\n');

  if (
    isCollapsedSegments(input.segments, phrases.length) ||
    input.segments.length === 0
  ) {
    return {
      fullText,
      mode: 'rebuild',
      updates: [],
      rebuilt: alignPhrasesToTimeline(
        phrases,
        input.segments,
        input.durationSeconds,
      ),
    };
  }

  if (phrases.length === input.segments.length) {
    return {
      fullText,
      mode: 'inplace',
      updates: input.segments.map((segment, index) => ({
        id: segment.id,
        text: phrases[index]!,
      })),
      rebuilt: [],
    };
  }

  if (input.replacedSegmentTexts) {
    return {
      fullText: formatLyricsFullText(input.replacedSegmentTexts.join('\n')),
      mode: 'inplace',
      updates: input.segments.map((segment, index) => ({
        id: segment.id,
        text: input.replacedSegmentTexts![index] ?? segment.text,
      })),
      rebuilt: [],
    };
  }

  const texts = assignPhrasesToSlotCount(phrases, input.segments.length);
  return {
    fullText: texts.filter(Boolean).join('\n'),
    mode: 'inplace',
    updates: input.segments.map((segment, index) => ({
      id: segment.id,
      text: texts[index] || segment.text,
    })),
    rebuilt: [],
  };
}
