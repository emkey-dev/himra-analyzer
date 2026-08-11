export type FlowDensityLabel = 'LOW' | 'MEDIUM' | 'HIGH' | 'BURST';

export interface FlowSegmentInput {
  id: string;
  index: number;
  start: number;
  end: number;
  text: string;
}

export interface ComputedFlowSegment {
  transcriptSegmentId: string;
  index: number;
  start: number;
  end: number;
  text: string;
  wordCount: number;
  estimatedSyllables: number;
  wordsPerSecond: number;
  syllablesPerSecond: number;
  pauseBeforeSeconds: number | null;
  density: FlowDensityLabel;
}

export interface ComputedFlowSummary {
  segmentCount: number;
  meanWordsPerSecond: number | null;
  peakWordsPerSecond: number | null;
  meanSyllablesPerSecond: number | null;
  peakSyllablesPerSecond: number | null;
  meanPauseSeconds: number | null;
  densityDominant: FlowDensityLabel | null;
  segments: ComputedFlowSegment[];
}

const TOKEN_RE = /[\p{L}\p{N}']+/gu;

/** Rough French / Nouchi syllable estimate (interpretation, not phonetic truth). */
export function estimateSyllables(word: string): number {
  const normalized = word
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z']/g, '');
  if (!normalized) return 0;

  const groups = normalized.match(/[aeiouy]+/g);
  let count = groups?.length ?? 0;
  if (count === 0) return 1;
  // Silent trailing e heuristic (approx.)
  if (normalized.length > 2 && normalized.endsWith('e') && !normalized.endsWith('ee')) {
    count = Math.max(1, count - 1);
  }
  return count;
}

export function tokenizeWords(text: string): string[] {
  return text.match(TOKEN_RE) ?? [];
}

export function classifyDensity(wordsPerSecond: number): FlowDensityLabel {
  if (wordsPerSecond >= 5.5) return 'BURST';
  if (wordsPerSecond >= 3.8) return 'HIGH';
  if (wordsPerSecond >= 2.2) return 'MEDIUM';
  return 'LOW';
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function dominantDensity(labels: FlowDensityLabel[]): FlowDensityLabel | null {
  if (labels.length === 0) return null;
  const counts: Record<FlowDensityLabel, number> = {
    LOW: 0,
    MEDIUM: 0,
    HIGH: 0,
    BURST: 0,
  };
  for (const label of labels) {
    counts[label] += 1;
  }
  return (Object.entries(counts) as Array<[FlowDensityLabel, number]>).sort(
    (a, b) => b[1] - a[1],
  )[0]?.[0] ?? null;
}

/**
 * Heuristic flow from transcript timing.
 * Empty / near-zero duration segments are skipped.
 */
export function computeFlowFromSegments(
  segments: FlowSegmentInput[],
): ComputedFlowSummary {
  const ordered = [...segments].sort((a, b) => a.index - b.index || a.start - b.start);
  const computed: ComputedFlowSegment[] = [];

  for (let i = 0; i < ordered.length; i += 1) {
    const segment = ordered[i]!;
    const words = tokenizeWords(segment.text);
    if (words.length === 0) continue;

    const duration = Math.max(segment.end - segment.start, 0.05);
    const syllables = words.reduce((sum, word) => sum + estimateSyllables(word), 0);
    const wordsPerSecond = words.length / duration;
    const syllablesPerSecond = syllables / duration;
    const previous = ordered[i - 1];
    const pauseBeforeSeconds =
      previous != null ? Math.max(0, segment.start - previous.end) : null;

    computed.push({
      transcriptSegmentId: segment.id,
      index: computed.length,
      start: segment.start,
      end: segment.end,
      text: segment.text,
      wordCount: words.length,
      estimatedSyllables: syllables,
      wordsPerSecond: Number(wordsPerSecond.toFixed(3)),
      syllablesPerSecond: Number(syllablesPerSecond.toFixed(3)),
      pauseBeforeSeconds:
        pauseBeforeSeconds == null
          ? null
          : Number(pauseBeforeSeconds.toFixed(3)),
      density: classifyDensity(wordsPerSecond),
    });
  }

  const wps = computed.map((segment) => segment.wordsPerSecond);
  const sps = computed.map((segment) => segment.syllablesPerSecond);
  const pauses = computed
    .map((segment) => segment.pauseBeforeSeconds)
    .filter((value): value is number => value != null);

  return {
    segmentCount: computed.length,
    meanWordsPerSecond:
      average(wps) == null ? null : Number(average(wps)!.toFixed(3)),
    peakWordsPerSecond: wps.length ? Number(Math.max(...wps).toFixed(3)) : null,
    meanSyllablesPerSecond:
      average(sps) == null ? null : Number(average(sps)!.toFixed(3)),
    peakSyllablesPerSecond: sps.length
      ? Number(Math.max(...sps).toFixed(3))
      : null,
    meanPauseSeconds:
      average(pauses) == null ? null : Number(average(pauses)!.toFixed(3)),
    densityDominant: dominantDensity(computed.map((segment) => segment.density)),
    segments: computed,
  };
}
