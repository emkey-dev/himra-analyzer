export type StructureLabelName =
  | 'INTRO'
  | 'VERSE'
  | 'HOOK'
  | 'BRIDGE'
  | 'OUTRO'
  | 'UNKNOWN';

export interface EnergySample {
  t: number;
  energy: number;
}

export interface SpeechSpan {
  start: number;
  end: number;
}

export interface StructureAnalyzerInput {
  durationSeconds: number;
  energyTimeline: EnergySample[];
  peakStart: number | null;
  peakEnd: number | null;
  transcriptSegments: SpeechSpan[];
}

export interface ComputedStructureSegment {
  index: number;
  start: number;
  end: number;
  label: StructureLabelName;
  confidence: number;
  meanEnergy: number;
  speechDensity: number;
}

export interface ComputedStructure {
  segmentCount: number;
  durationSeconds: number;
  segments: ComputedStructureSegment[];
}

interface WindowStats {
  start: number;
  end: number;
  meanEnergy: number;
  speechDensity: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = clamp(Math.floor((sorted.length - 1) * p), 0, sorted.length - 1);
  return sorted[idx]!;
}

function meanEnergyInRange(
  timeline: EnergySample[],
  start: number,
  end: number,
): number {
  const samples = timeline.filter((p) => p.t >= start && p.t < end);
  if (samples.length === 0) {
    // nearest sample
    if (timeline.length === 0) return 0;
    const mid = (start + end) / 2;
    let best = timeline[0]!;
    let bestDist = Math.abs(best.t - mid);
    for (const sample of timeline) {
      const dist = Math.abs(sample.t - mid);
      if (dist < bestDist) {
        best = sample;
        bestDist = dist;
      }
    }
    return best.energy;
  }
  return samples.reduce((sum, s) => sum + s.energy, 0) / samples.length;
}

function speechDensityInRange(
  spans: SpeechSpan[],
  start: number,
  end: number,
): number {
  const width = end - start;
  if (width <= 0) return 0;
  let covered = 0;
  for (const span of spans) {
    const overlap = Math.min(end, span.end) - Math.max(start, span.start);
    if (overlap > 0) covered += overlap;
  }
  return clamp(covered / width, 0, 1);
}

function buildWindows(
  duration: number,
  timeline: EnergySample[],
  spans: SpeechSpan[],
): WindowStats[] {
  const windowSize = clamp(duration / 12, 6, 16);
  const windows: WindowStats[] = [];
  for (let start = 0; start < duration; start += windowSize) {
    const end = Math.min(duration, start + windowSize);
    if (end - start < 2) break;
    windows.push({
      start,
      end,
      meanEnergy: meanEnergyInRange(timeline, start, end),
      speechDensity: speechDensityInRange(spans, start, end),
    });
  }
  return windows;
}

function labelWindow(
  window: WindowStats,
  duration: number,
  medianEnergy: number,
  highEnergy: number,
  peakStart: number | null,
  peakEnd: number | null,
): { label: StructureLabelName; confidence: number } {
  const mid = (window.start + window.end) / 2;
  const early = mid < duration * 0.14;
  const late = mid > duration * 0.86;
  const overlapsPeak =
    peakStart != null &&
    peakEnd != null &&
    window.start < peakEnd &&
    window.end > peakStart;

  if (early && window.meanEnergy <= medianEnergy * 1.05 && window.speechDensity < 0.35) {
    return { label: 'INTRO', confidence: 0.62 };
  }
  if (late && window.meanEnergy <= medianEnergy * 1.1) {
    return { label: 'OUTRO', confidence: 0.6 };
  }
  if (overlapsPeak || window.meanEnergy >= highEnergy) {
    return { label: 'HOOK', confidence: overlapsPeak ? 0.72 : 0.58 };
  }
  if (window.speechDensity < 0.18 && mid > duration * 0.3 && mid < duration * 0.75) {
    return { label: 'BRIDGE', confidence: 0.5 };
  }
  if (window.speechDensity >= 0.25) {
    return { label: 'VERSE', confidence: 0.55 };
  }
  if (early) return { label: 'INTRO', confidence: 0.45 };
  if (late) return { label: 'OUTRO', confidence: 0.45 };
  return { label: 'UNKNOWN', confidence: 0.35 };
}

function mergeAdjacent(
  labeled: Array<WindowStats & { label: StructureLabelName; confidence: number }>,
): ComputedStructureSegment[] {
  if (labeled.length === 0) return [];
  const merged: ComputedStructureSegment[] = [];
  let current = { ...labeled[0]! };

  for (let i = 1; i < labeled.length; i += 1) {
    const next = labeled[i]!;
    if (next.label === current.label) {
      current = {
        ...current,
        end: next.end,
        meanEnergy: (current.meanEnergy + next.meanEnergy) / 2,
        speechDensity: (current.speechDensity + next.speechDensity) / 2,
        confidence: Math.max(current.confidence, next.confidence),
      };
    } else {
      merged.push({
        index: merged.length,
        start: Number(current.start.toFixed(3)),
        end: Number(current.end.toFixed(3)),
        label: current.label,
        confidence: Number(current.confidence.toFixed(3)),
        meanEnergy: Number(current.meanEnergy.toFixed(4)),
        speechDensity: Number(current.speechDensity.toFixed(4)),
      });
      current = { ...next };
    }
  }

  merged.push({
    index: merged.length,
    start: Number(current.start.toFixed(3)),
    end: Number(current.end.toFixed(3)),
    label: current.label,
    confidence: Number(current.confidence.toFixed(3)),
    meanEnergy: Number(current.meanEnergy.toFixed(4)),
    speechDensity: Number(current.speechDensity.toFixed(4)),
  });

  return merged;
}

/**
 * Hybrid structure heuristic: energy timeline + speech coverage + peak window.
 * Always INTERPRETATION — not a musicological ground truth.
 */
export function computeStructureFromSignals(
  input: StructureAnalyzerInput,
): ComputedStructure {
  const fromTimeline =
    input.energyTimeline.length > 0
      ? input.energyTimeline[input.energyTimeline.length - 1]!.t
      : 0;
  const fromSpeech =
    input.transcriptSegments.length > 0
      ? Math.max(...input.transcriptSegments.map((s) => s.end))
      : 0;
  const duration = Math.max(input.durationSeconds, fromTimeline, fromSpeech, 1);

  const windows = buildWindows(
    duration,
    input.energyTimeline,
    input.transcriptSegments,
  );

  if (windows.length === 0) {
    return {
      segmentCount: 1,
      durationSeconds: duration,
      segments: [
        {
          index: 0,
          start: 0,
          end: Number(duration.toFixed(3)),
          label: 'UNKNOWN',
          confidence: 0.2,
          meanEnergy: 0,
          speechDensity: 0,
        },
      ],
    };
  }

  const energies = [...windows.map((w) => w.meanEnergy)].sort((a, b) => a - b);
  const medianEnergy = percentile(energies, 0.5);
  const highEnergy = percentile(energies, 0.75);

  const labeled = windows.map((window) => {
    const { label, confidence } = labelWindow(
      window,
      duration,
      medianEnergy,
      highEnergy,
      input.peakStart,
      input.peakEnd,
    );
    return { ...window, label, confidence };
  });

  // Soft guarantee: first window often intro on longer tracks
  if (
    duration >= 45 &&
    labeled[0] &&
    labeled[0].label === 'UNKNOWN' &&
    labeled[0].meanEnergy <= medianEnergy
  ) {
    labeled[0].label = 'INTRO';
    labeled[0].confidence = 0.48;
  }

  const segments = mergeAdjacent(labeled);
  return {
    segmentCount: segments.length,
    durationSeconds: Number(duration.toFixed(3)),
    segments,
  };
}
