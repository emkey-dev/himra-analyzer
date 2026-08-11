/**
 * Engagement KPIs v2 — listener-facing scores 0–1.
 * Fixes v1 bias against constantly intense / wall-of-sound tracks.
 */

export type EngagementKpis = {
  energy: number;
  tonus: number;
  appeal: number;
  replayability: number;
  popularity: number;
  version: string;
  claimKind: 'INTERPRETATION';
  source?: 'heuristic' | 'heuristic+llm';
  rationale?: string | null;
};

export const ENGAGEMENT_VERSION = 'engagement-heuristic-v2';

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/** Lift mid scores so intense tracks land higher without saturating everything. */
function perceptualLift(value: number): number {
  const x = clamp01(value);
  // Smoothstep-ish boost in the 0.35–0.85 band
  return clamp01(0.08 + Math.pow(x, 0.72) * 0.92);
}

function tempoDrive(bpm: number | null | undefined): number {
  if (bpm == null || bpm <= 0) return 0.48;
  if (bpm >= 95 && bpm <= 135) {
    return clamp01(0.88 + 0.12 * (1 - Math.abs(bpm - 115) / 40));
  }
  if (bpm >= 80 && bpm < 95) {
    return clamp01(0.55 + ((bpm - 80) / 15) * 0.33);
  }
  if (bpm > 135 && bpm <= 170) {
    return clamp01(0.82 - ((bpm - 135) / 35) * 0.25);
  }
  return 0.38;
}

function durationReplayScore(duration: number | null | undefined): number {
  if (duration == null || duration <= 0) return 0.45;
  const peak = 200;
  if (duration < 75) return clamp01((duration / 75) * 0.5);
  if (duration <= peak) {
    return clamp01(0.55 + ((duration - 75) / (peak - 75)) * 0.45);
  }
  if (duration <= 420) {
    return clamp01(1 - ((duration - peak) / (420 - peak)) * 0.5);
  }
  return 0.38;
}

function timelineStats(
  energyTimeline?: Array<{ t?: number; energy?: number }> | null,
): { mean: number; p75: number; p90: number; std: number } {
  const energies = (energyTimeline ?? [])
    .map((point) =>
      typeof point.energy === 'number' && Number.isFinite(point.energy)
        ? point.energy
        : null,
    )
    .filter((value): value is number => value != null)
    .sort((a, b) => a - b);

  if (energies.length === 0) {
    return { mean: 0, p75: 0, p90: 0, std: 0 };
  }

  const mean = energies.reduce((acc, value) => acc + value, 0) / energies.length;
  const p75 = energies[Math.floor((energies.length - 1) * 0.75)] ?? mean;
  const p90 = energies[Math.floor((energies.length - 1) * 0.9)] ?? mean;
  const variance =
    energies.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
    energies.length;
  return { mean, p75, p90, std: Math.sqrt(variance) };
}

export function deriveEngagementKpis(input: {
  meanRms?: number | null;
  meanEnergy?: number | null;
  peakScore?: number | null;
  peakStart?: number | null;
  peakEnd?: number | null;
  bpm?: number | null;
  bpmConfidence?: number | null;
  durationSeconds?: number | null;
  spectralCentroidMean?: number | null;
  sampleRate?: number | null;
  energyTimeline?: Array<{ t?: number; energy?: number }> | null;
  meanWordsPerSecond?: number | null;
  densityDominant?: string | null;
  popularityHint?: number | null;
}): EngagementKpis {
  const meanEnergy = input.meanEnergy ?? 0;
  const meanRms = input.meanRms ?? 0;
  const peakScore = input.peakScore ?? meanEnergy;
  const stats = timelineStats(input.energyTimeline);
  const sustain = clamp01(Math.max(meanEnergy, stats.mean));
  const highBand = clamp01(0.45 * stats.p75 + 0.55 * stats.p90);
  const dynamics = clamp01(stats.std * 2.4);

  // Mastered club/rap tracks often sit ~0.08–0.25 mean RMS after librosa load.
  const loudness = clamp01(
    Math.log1p(Math.max(meanRms, 0) * 28) / Math.log1p(6),
  );

  // Wall-of-sound: high sustain should count as energy, not only contrast.
  const intensity = clamp01(
    0.28 * sustain + 0.34 * highBand + 0.22 * peakScore + 0.16 * loudness,
  );
  const energy = perceptualLift(
    clamp01(0.55 * intensity + 0.3 * loudness + 0.15 * tempoDrive(input.bpm)),
  );

  const tempo = tempoDrive(input.bpm);
  const flowBoost =
    input.meanWordsPerSecond != null
      ? clamp01(input.meanWordsPerSecond / 4.2)
      : input.densityDominant === 'BURST' || input.densityDominant === 'HIGH'
        ? 0.72
        : 0.4;
  const tonus = perceptualLift(
    clamp01(0.36 * energy + 0.26 * tempo + 0.2 * flowBoost + 0.18 * Math.max(dynamics, highBand * 0.7)),
  );

  // v1 wrongly punished constant intensity (low peak-mean contrast).
  const contrast = clamp01((peakScore - meanEnergy) * 1.6 + 0.25);
  const sustainedHook = clamp01(highBand * 0.85 + sustain * 0.15);
  const hookSignal = Math.max(contrast, sustainedHook * 0.92);
  const duration = input.durationSeconds ?? 0;
  let peakPlacement = 0.55;
  if (input.peakStart != null && input.peakEnd != null && duration > 0) {
    const mid = (input.peakStart + input.peakEnd) / 2;
    peakPlacement = clamp01(1 - Math.abs(mid / duration - 0.48) / 0.48);
  }
  const sampleRate = input.sampleRate ?? 22050;
  let brightnessScore = 0.55;
  if (input.spectralCentroidMean != null && sampleRate > 0) {
    const brightness = input.spectralCentroidMean / (sampleRate / 2);
    brightnessScore = clamp01(1 - Math.abs(brightness - 0.24) / 0.3);
  }
  const appeal = perceptualLift(
    clamp01(
      0.34 * energy +
        0.3 * hookSignal +
        0.2 * peakPlacement +
        0.16 * brightnessScore,
    ),
  );

  const variety = clamp01(0.4 + Math.max(dynamics, 0.25) * 0.6);
  const stability = clamp01(input.bpmConfidence ?? 0.5);
  const replayability = perceptualLift(
    clamp01(
      0.32 * appeal +
        0.24 * durationReplayScore(duration) +
        0.24 * variety +
        0.2 * stability,
    ),
  );

  // Popularity proxy without external charts: sonic + replay + optional LLM hint.
  const sonicPop = clamp01(0.4 * energy + 0.35 * appeal + 0.25 * tonus);
  const popularity = perceptualLift(
    clamp01(
      input.popularityHint != null
        ? 0.45 * sonicPop + 0.55 * clamp01(input.popularityHint)
        : 0.55 * sonicPop + 0.45 * replayability,
    ),
  );

  return {
    energy: Number(energy.toFixed(4)),
    tonus: Number(tonus.toFixed(4)),
    appeal: Number(appeal.toFixed(4)),
    replayability: Number(replayability.toFixed(4)),
    popularity: Number(popularity.toFixed(4)),
    version: ENGAGEMENT_VERSION,
    claimKind: 'INTERPRETATION',
    source: 'heuristic',
  };
}

export function normalizeEngagementKpis(raw: unknown): EngagementKpis | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const energy = Number(value.energy);
  const tonus = Number(value.tonus);
  const appeal = Number(value.appeal);
  const replayability = Number(value.replayability);
  const popularity =
    value.popularity == null ? Number.NaN : Number(value.popularity);
  if (
    ![energy, tonus, appeal, replayability].every(
      (item) => Number.isFinite(item) && item >= 0 && item <= 1,
    )
  ) {
    return null;
  }
  return {
    energy,
    tonus,
    appeal,
    replayability,
    popularity: Number.isFinite(popularity)
      ? popularity
      : Number(
          clamp01(0.4 * energy + 0.35 * appeal + 0.25 * tonus).toFixed(4),
        ),
    version:
      typeof value.version === 'string' ? value.version : ENGAGEMENT_VERSION,
    claimKind: 'INTERPRETATION',
    source:
      value.source === 'heuristic+llm' || value.source === 'heuristic'
        ? value.source
        : 'heuristic',
    rationale:
      typeof value.rationale === 'string' ? value.rationale : null,
  };
}

export function mergeLlmCalibration(
  base: EngagementKpis,
  llm: {
    popularity?: number;
    energy?: number;
    tonus?: number;
    appeal?: number;
    replayability?: number;
    rationale?: string;
  },
): EngagementKpis {
  const blend = (heuristic: number, suggested?: number, weight = 0.4) => {
    if (suggested == null || !Number.isFinite(suggested)) return heuristic;
    return Number(
      clamp01(heuristic * (1 - weight) + clamp01(suggested) * weight).toFixed(
        4,
      ),
    );
  };

  // Popularity trusts the model more (chart/fame is not in the waveform).
  const popularity = blend(base.popularity, llm.popularity, 0.65);

  return {
    energy: blend(base.energy, llm.energy, 0.35),
    tonus: blend(base.tonus, llm.tonus, 0.35),
    appeal: blend(base.appeal, llm.appeal, 0.4),
    replayability: blend(base.replayability, llm.replayability, 0.4),
    popularity: Number(popularity.toFixed(4)),
    version: ENGAGEMENT_VERSION,
    claimKind: 'INTERPRETATION',
    source: 'heuristic+llm',
    rationale: llm.rationale?.trim() || base.rationale || null,
  };
}
