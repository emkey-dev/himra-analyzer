import {
  applyReplacementsGlobally,
  assignPhrasesToSlotCount,
  detectWordReplacements,
} from './text-replacements';
import { extractNonFrenchTokens } from './french-common-words';
import { formatLyricsFullText, splitLyricsIntoPhrases } from './lyrics-lines';

describe('text-replacements', () => {
  it('replaces a word everywhere', () => {
    const out = applyReplacementsGlobally('go go les gars go', [
      { from: 'go', to: 'goh' },
    ]);
    expect(out).toBe('goh goh les gars goh');
  });

  it('detects substitutions', () => {
    const reps = detectWordReplacements(
      'je vais go au marché',
      'je vais goh au marché',
    );
    expect(reps).toEqual([{ from: 'go', to: 'goh' }]);
  });

  it('keeps slot count when packing phrases', () => {
    expect(assignPhrasesToSlotCount(['a', 'b', 'c', 'd'], 2)).toHaveLength(2);
  });
});

describe('french-common-words', () => {
  it('flags nouchi-like tokens', () => {
    expect(extractNonFrenchTokens('je vais go drap bra')).toEqual(
      expect.arrayContaining(['go', 'drap', 'bra']),
    );
    expect(extractNonFrenchTokens('je vais au marché')).toEqual([]);
  });
});

describe('lyrics format', () => {
  it('formats lines', () => {
    expect(formatLyricsFullText('A. B!')).toBe('A.\nB!');
    expect(splitLyricsIntoPhrases('A\nB').length).toBe(2);
  });
});
