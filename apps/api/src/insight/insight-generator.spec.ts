import {
  buildTemplateInsight,
  type InsightEvidenceBundle,
} from './insight-generator';

describe('insight-generator', () => {
  const base: InsightEvidenceBundle = {
    trackTitle: 'Demo Tone',
    artistName: 'HIMRA',
    transcriptLanguage: null,
    transcriptPreview: null,
    hasSpeech: false,
    bpm: 120,
    keyApproximate: 'C',
    mode: 'major',
    meanEnergy: 0.42,
    peakStart: 1.2,
    peakEnd: 2.4,
    nouchiTotal: 0,
    nouchiTopTerms: [],
    flowSegmentCount: 0,
    meanWordsPerSecond: null,
    peakWordsPerSecond: null,
    densityDominant: null,
    retrieval: [],
  };

  it('builds a template insight from audio facts', () => {
    const insight = buildTemplateInsight(base);
    expect(insight.provider).toBe('template');
    expect(insight.grounded).toBe(true);
    expect(insight.claims.some((claim) => claim.kind === 'FACT')).toBe(true);
    expect(insight.summary).toContain('HIMRA');
  });

  it('includes nouchi and flow claims when speech exists', () => {
    const insight = buildTemplateInsight({
      ...base,
      hasSpeech: true,
      transcriptLanguage: 'fr',
      nouchiTotal: 2,
      nouchiTopTerms: ['go', 'drap'],
      flowSegmentCount: 4,
      meanWordsPerSecond: 2.5,
      peakWordsPerSecond: 5.1,
      densityDominant: 'MEDIUM',
    });
    expect(insight.claims.some((claim) => claim.text.includes('Nouchi'))).toBe(
      true,
    );
    expect(insight.claims.some((claim) => claim.text.includes('Flow'))).toBe(
      true,
    );
  });
});
