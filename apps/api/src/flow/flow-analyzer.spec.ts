import {
  classifyDensity,
  computeFlowFromSegments,
  estimateSyllables,
  tokenizeWords,
} from './flow-analyzer';

describe('flow-analyzer', () => {
  it('estimates syllables with a French silent-e heuristic', () => {
    expect(estimateSyllables('rap')).toBe(1);
    expect(estimateSyllables('parole')).toBeGreaterThanOrEqual(2);
    expect(tokenizeWords("On dit quoi, c'est drap")).toEqual([
      'On',
      'dit',
      'quoi',
      "c'est",
      'drap',
    ]);
  });

  it('classifies density buckets', () => {
    expect(classifyDensity(1.0)).toBe('LOW');
    expect(classifyDensity(3.0)).toBe('MEDIUM');
    expect(classifyDensity(4.5)).toBe('HIGH');
    expect(classifyDensity(6.0)).toBe('BURST');
  });

  it('computes per-segment flow metrics and pauses', () => {
    const summary = computeFlowFromSegments([
      {
        id: 'a',
        index: 0,
        start: 0,
        end: 2,
        text: 'un deux trois quatre',
      },
      {
        id: 'b',
        index: 1,
        start: 2.5,
        end: 3,
        text: 'go go go go go go',
      },
    ]);

    expect(summary.segmentCount).toBe(2);
    expect(summary.segments[0]?.wordsPerSecond).toBe(2);
    expect(summary.segments[0]?.density).toBe('LOW');
    expect(summary.segments[1]?.pauseBeforeSeconds).toBe(0.5);
    expect(summary.segments[1]?.density).toBe('BURST');
    expect(summary.peakWordsPerSecond).toBeGreaterThan(
      summary.meanWordsPerSecond ?? 0,
    );
  });

  it('returns empty summary for empty transcript', () => {
    const summary = computeFlowFromSegments([]);
    expect(summary.segmentCount).toBe(0);
    expect(summary.densityDominant).toBeNull();
  });
});
