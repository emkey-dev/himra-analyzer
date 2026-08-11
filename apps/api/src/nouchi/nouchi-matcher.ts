export type LexiconMatchKind = 'DETECTED' | 'POTENTIAL' | 'UNKNOWN';

export interface LexiconEntryLike {
  id: string;
  term: string;
  normalized: string;
  aliases: string[];
  kind: LexiconMatchKind;
}

export interface TranscriptSegmentLike {
  id: string;
  start: number;
  end: number;
  text: string;
}

export interface NouchiMatch {
  transcriptSegmentId: string;
  lexiconId: string;
  start: number;
  end: number;
  surfaceForm: string;
  normalizedForm: string;
  kind: LexiconMatchKind;
  confidence: number;
  contextSnippet: string;
  charStart: number;
  charEnd: number;
}

export function normalizeNouchiText(value: string): string {
  return value
    .normalize('NFC')
    .toLowerCase()
    .replace(/['’`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildPattern(phrase: string): RegExp {
  const parts = phrase.split(' ').filter(Boolean).map(escapeRegex);
  const body = parts.join('\\s+');
  // Avoid matching inside longer alphanumeric tokens
  return new RegExp(`(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])`, 'giu');
}

function mapOffsets(
  segmentStart: number,
  segmentEnd: number,
  textLength: number,
  charStart: number,
  charEnd: number,
): { start: number; end: number } {
  if (textLength <= 0) {
    return { start: segmentStart, end: segmentEnd };
  }
  const duration = Math.max(segmentEnd - segmentStart, 0);
  return {
    start: segmentStart + (duration * charStart) / textLength,
    end: segmentStart + (duration * charEnd) / textLength,
  };
}

/**
 * Rule-based Nouchi lexicon matcher.
 * Longer phrases win; overlapping spans are skipped.
 */
export function matchNouchiInSegments(
  segments: TranscriptSegmentLike[],
  lexicon: LexiconEntryLike[],
): NouchiMatch[] {
  const patterns = lexicon
    .flatMap((entry) => {
      const forms = [
        entry.normalized,
        ...entry.aliases.map(normalizeNouchiText),
      ].filter(Boolean);
      const unique = [...new Set(forms)];
      return unique.map((form) => ({
        entry,
        form,
        pattern: buildPattern(form),
        length: form.length,
      }));
    })
    .sort((a, b) => b.length - a.length);

  const matches: NouchiMatch[] = [];

  for (const segment of segments) {
    const text = segment.text ?? '';
    if (!text.trim()) continue;

    const occupied = new Array(text.length).fill(false);

    for (const candidate of patterns) {
      candidate.pattern.lastIndex = 0;
      let found: RegExpExecArray | null;
      while ((found = candidate.pattern.exec(text)) !== null) {
        const charStart = found.index;
        const charEnd = charStart + found[0].length;
        if (occupied.slice(charStart, charEnd).some(Boolean)) {
          continue;
        }
        for (let i = charStart; i < charEnd; i += 1) {
          occupied[i] = true;
        }

        const timing = mapOffsets(
          segment.start,
          segment.end,
          text.length,
          charStart,
          charEnd,
        );

        const kind = candidate.entry.kind;
        const confidence =
          kind === 'DETECTED' ? 0.92 : kind === 'POTENTIAL' ? 0.62 : 0.35;

        matches.push({
          transcriptSegmentId: segment.id,
          lexiconId: candidate.entry.id,
          start: timing.start,
          end: timing.end,
          surfaceForm: found[0],
          normalizedForm: candidate.form,
          kind,
          confidence,
          contextSnippet: text.slice(
            Math.max(0, charStart - 24),
            Math.min(text.length, charEnd + 24),
          ),
          charStart,
          charEnd,
        });
      }
    }
  }

  return matches.sort((a, b) => a.start - b.start || a.charStart - b.charStart);
}
