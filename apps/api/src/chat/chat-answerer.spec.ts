import {
  buildTemplateChatAnswer,
  type ChatEvidence,
} from './chat-answerer';

describe('chat-answerer', () => {
  const evidence: ChatEvidence = {
    trackTitle: 'Demo Track',
    artistName: 'HIMRA',
    status: 'COMPLETED',
    transcriptLanguage: 'fr',
    transcriptPreview: 'eh gars on est là',
    hasSpeech: true,
    bpm: 96.4,
    bpmConfidence: 0.82,
    keyApproximate: 'A',
    mode: 'minor',
    meanEnergy: 0.44,
    peakStart: 42,
    peakEnd: 48,
    peakScore: 0.91,
    nouchiTotal: 3,
    nouchiTopTerms: ['gars', 'djo'],
    flowSegmentCount: 12,
    meanWordsPerSecond: 3.2,
    peakWordsPerSecond: 5.1,
    densityDominant: 'MEDIUM',
    insightSummary: 'A grounded demo insight.',
    retrieval: [
      {
        id: '1',
        source: 'nouchi_lexicon',
        title: 'gars',
        text: 'friend / guy',
        score: 0.5,
      },
    ],
  };

  it('answers BPM as FACT', () => {
    const answer = buildTemplateChatAnswer('Quel est le BPM ?', evidence);
    expect(answer.claimKind).toBe('FACT');
    expect(answer.content).toContain('96.4');
  });

  it('answers peak window', () => {
    const answer = buildTemplateChatAnswer('Where is the intensity peak?', evidence);
    expect(answer.claimKind).toBe('FACT');
    expect(answer.content).toMatch(/0:42/);
  });

  it('marks unknown topics UNCERTAIN', () => {
    const answer = buildTemplateChatAnswer(
      'Did this song win a Grammy?',
      evidence,
    );
    expect(answer.claimKind).toBe('UNCERTAIN');
  });
});
