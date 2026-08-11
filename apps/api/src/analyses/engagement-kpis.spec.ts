import {
  deriveEngagementKpis,
  mergeLlmCalibration,
  normalizeEngagementKpis,
} from './engagement-kpis';

describe('engagement-kpis v2', () => {
  it('scores wall-of-sound intense tracks high (not mediocre)', () => {
    const intense = deriveEngagementKpis({
      meanRms: 0.16,
      meanEnergy: 0.72,
      peakScore: 0.78,
      peakStart: 40,
      peakEnd: 55,
      bpm: 118,
      bpmConfidence: 0.75,
      durationSeconds: 195,
      spectralCentroidMean: 2600,
      sampleRate: 22050,
      energyTimeline: Array.from({ length: 40 }, (_, index) => ({
        t: index * 5,
        energy: 0.65 + (index % 5) * 0.04,
      })),
      meanWordsPerSecond: 3.4,
      densityDominant: 'HIGH',
    });

    expect(intense.energy).toBeGreaterThan(0.7);
    expect(intense.tonus).toBeGreaterThan(0.65);
    expect(intense.appeal).toBeGreaterThan(0.65);
    expect(intense.popularity).toBeGreaterThan(0.6);
    expect(intense.version).toContain('v2');
  });

  it('merges LLM popularity calibration', () => {
    const base = deriveEngagementKpis({
      meanRms: 0.12,
      meanEnergy: 0.55,
      peakScore: 0.7,
      bpm: 110,
      durationSeconds: 180,
    });
    const merged = mergeLlmCalibration(base, {
      popularity: 0.92,
      energy: 0.88,
      rationale: 'Artiste très diffusé, son club intense.',
    });
    expect(merged.source).toBe('heuristic+llm');
    expect(merged.popularity).toBeGreaterThan(base.popularity);
    expect(merged.rationale).toContain('Artiste');
  });

  it('normalizes stored payload with popularity fallback', () => {
    const normalized = normalizeEngagementKpis({
      energy: 0.7,
      tonus: 0.65,
      appeal: 0.6,
      replayability: 0.58,
    });
    expect(normalized?.popularity).toBeGreaterThan(0.5);
  });
});
