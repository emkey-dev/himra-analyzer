import {
  alignPhrasesToTimeline,
  formatLyricsFullText,
  isCollapsedSegments,
  splitLyricsIntoPhrases,
} from './lyrics-lines';

describe('lyrics-lines sync blocks', () => {
  it('keeps existing newlines as phrases', () => {
    expect(splitLyricsIntoPhrases('a\nb\nc')).toEqual(['a', 'b', 'c']);
  });

  it('formats full text as one phrase per line', () => {
    expect(formatLyricsFullText('Hello. World!')).toBe('Hello.\nWorld!');
  });

  it('detects collapsed mega-block', () => {
    const wall = Array.from({ length: 80 }, () => 'mot').join(' ');
    expect(
      isCollapsedSegments([{ text: wall }], splitLyricsIntoPhrases(wall).length),
    ).toBe(true);
  });

  it('rebuilds one phrase per timed block from a mega-segment', () => {
    const wall = Array.from({ length: 40 }, (_, i) => `mot${i}`).join(' ');
    const phrases = splitLyricsIntoPhrases(wall);
    const timed = alignPhrasesToTimeline(
      phrases,
      [{ start: 0, end: 25 }],
      25,
    );
    expect(timed.length).toBe(phrases.length);
    expect(timed.length).toBeGreaterThan(1);
    expect(timed[0]!.start).toBe(0);
    expect(timed[timed.length - 1]!.end).toBeCloseTo(25, 1);
  });

  it('preserves timings when phrase count matches segments', () => {
    const timed = alignPhrasesToTimeline(
      ['un', 'deux'],
      [
        { start: 0, end: 1 },
        { start: 1, end: 2 },
      ],
    );
    expect(timed).toEqual([
      { index: 0, start: 0, end: 1, text: 'un' },
      { index: 1, start: 1, end: 2, text: 'deux' },
    ]);
  });
});
