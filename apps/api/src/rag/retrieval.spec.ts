import {
  retrieveTopChunks,
  scoreDocument,
  tokenizeQuery,
} from './retrieval';

describe('retrieval', () => {
  it('tokenizes and scores overlapping documents', () => {
    const query = tokenizeQuery('go drap au djassa');
    expect(query).toEqual(expect.arrayContaining(['go', 'drap', 'djassa']));
    const score = scoreDocument(query, tokenizeQuery('drap go marché djassa'));
    expect(score).toBeGreaterThan(0.2);
  });

  it('returns top chunks by lexical overlap', () => {
    const chunks = retrieveTopChunks(
      'on dit quoi avec la go',
      [
        {
          id: '1',
          source: 'nouchi_lexicon',
          title: 'go',
          text: 'fille / petite amie',
          tokens: tokenizeQuery('go fille amie'),
        },
        {
          id: '2',
          source: 'nouchi_lexicon',
          title: 'on dit quoi',
          text: 'salut',
          tokens: tokenizeQuery('on dit quoi salut'),
        },
        {
          id: '3',
          source: 'nouchi_lexicon',
          title: 'sôrô',
          text: 'argent',
          tokens: tokenizeQuery('soro argent'),
        },
      ],
      2,
    );

    expect(chunks).toHaveLength(2);
    expect(chunks[0]?.title).toBe('on dit quoi');
    expect(chunks.every((chunk) => chunk.score > 0)).toBe(true);
  });
});
