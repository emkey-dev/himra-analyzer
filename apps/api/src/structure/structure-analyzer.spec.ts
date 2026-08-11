import { computeStructureFromSignals } from './structure-analyzer';

describe('structure-analyzer', () => {
  it('labels intro / hook / outro on a synthetic timeline', () => {
    const duration = 120;
    const energyTimeline = Array.from({ length: 120 }, (_, t) => {
      let energy = 0.25;
      if (t < 12) energy = 0.12;
      else if (t >= 48 && t < 64) energy = 0.9;
      else if (t > 105) energy = 0.15;
      else energy = 0.4;
      return { t, energy };
    });

    const result = computeStructureFromSignals({
      durationSeconds: duration,
      energyTimeline,
      peakStart: 48,
      peakEnd: 64,
      transcriptSegments: [
        { start: 14, end: 40 },
        { start: 48, end: 62 },
        { start: 70, end: 95 },
      ],
    });

    expect(result.segmentCount).toBeGreaterThanOrEqual(3);
    expect(result.segments[0]?.label).toBe('INTRO');
    expect(result.segments.some((s) => s.label === 'HOOK')).toBe(true);
    expect(result.segments[result.segments.length - 1]?.label).toBe('OUTRO');
  });

  it('returns a fallback UNKNOWN segment when empty', () => {
    const result = computeStructureFromSignals({
      durationSeconds: 0,
      energyTimeline: [],
      peakStart: null,
      peakEnd: null,
      transcriptSegments: [],
    });
    expect(result.segments).toHaveLength(1);
    expect(result.segments[0]?.label).toBe('UNKNOWN');
  });
});
