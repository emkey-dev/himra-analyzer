import { matchNouchiInSegments } from './nouchi-matcher';

describe('matchNouchiInSegments', () => {
  const lexicon = [
    {
      id: 'lex-go',
      term: 'go',
      normalized: 'go',
      aliases: ['gos'],
      kind: 'DETECTED' as const,
    },
    {
      id: 'lex-drap',
      term: 'drap',
      normalized: 'drap',
      aliases: ["c'est drap"],
      kind: 'DETECTED' as const,
    },
    {
      id: 'lex-ondit',
      term: 'on dit quoi',
      normalized: 'on dit quoi',
      aliases: [],
      kind: 'DETECTED' as const,
    },
    {
      id: 'lex-bra',
      term: 'bra',
      normalized: 'bra',
      aliases: [],
      kind: 'POTENTIAL' as const,
    },
  ];

  it('detects multi-word phrases before shorter tokens', () => {
    const matches = matchNouchiInSegments(
      [
        {
          id: 'seg-1',
          start: 0,
          end: 4,
          text: "On dit quoi bra, c'est drap avec la go",
        },
      ],
      lexicon,
    );

    const forms = matches.map((m) => m.normalizedForm);
    expect(forms).toEqual(
      expect.arrayContaining(['on dit quoi', "c'est drap", 'bra', 'go']),
    );
    expect(forms).not.toContain('drap');
  });

  it('does not match inside longer words', () => {
    const matches = matchNouchiInSegments(
      [{ id: 'seg-1', start: 0, end: 2, text: 'cargo going' }],
      lexicon,
    );
    expect(matches).toHaveLength(0);
  });

  it('maps timing within the segment window', () => {
    const matches = matchNouchiInSegments(
      [{ id: 'seg-1', start: 10, end: 20, text: 'xxxx go xxxx' }],
      lexicon,
    );
    expect(matches).toHaveLength(1);
    expect(matches[0]?.start).toBeGreaterThan(10);
    expect(matches[0]?.end).toBeLessThan(20);
    expect(matches[0]?.kind).toBe('DETECTED');
  });
});
