import { computeRetentionCutoff, filterExpiredCandidates } from './retention-policy';

describe('retention-policy', () => {
  const now = new Date('2026-08-11T12:00:00.000Z');

  it('computes cutoff N days before now (UTC)', () => {
    const cutoff = computeRetentionCutoff(now, 30);
    expect(cutoff.toISOString()).toBe('2026-07-12T12:00:00.000Z');
  });

  it('rejects non-positive retention days', () => {
    expect(() => computeRetentionCutoff(now, 0)).toThrow();
  });

  it('filters only non-deleted files older than cutoff', () => {
    const cutoff = computeRetentionCutoff(now, 30);
    const files = [
      {
        id: 'keep-fresh',
        objectKey: 'a/fresh.mp3',
        createdAt: new Date('2026-08-01T00:00:00.000Z'),
        deletedAt: null,
      },
      {
        id: 'purge-old',
        objectKey: 'a/old.mp3',
        createdAt: new Date('2026-06-01T00:00:00.000Z'),
        deletedAt: null,
      },
      {
        id: 'already-gone',
        objectKey: 'a/gone.mp3',
        createdAt: new Date('2026-05-01T00:00:00.000Z'),
        deletedAt: new Date('2026-07-01T00:00:00.000Z'),
      },
    ];

    const expired = filterExpiredCandidates(files, cutoff);
    expect(expired.map((e) => e.id)).toEqual(['purge-old']);
  });
});
