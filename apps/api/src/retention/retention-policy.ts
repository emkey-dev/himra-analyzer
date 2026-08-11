/**
 * Pure helpers for audio retention (Phase 14).
 * Soft-delete + S3 purge after AUDIO_RETENTION_DAYS; analysis metadata is kept.
 */

export interface RetentionCandidate {
  id: string;
  objectKey: string;
  createdAt: Date;
}

export function computeRetentionCutoff(
  now: Date,
  retentionDays: number,
): Date {
  if (retentionDays <= 0) {
    throw new Error('retentionDays must be > 0');
  }
  const cutoff = new Date(now);
  cutoff.setUTCDate(cutoff.getUTCDate() - retentionDays);
  return cutoff;
}

export function isExpiredAudio(
  createdAt: Date,
  cutoff: Date,
  deletedAt: Date | null,
): boolean {
  if (deletedAt != null) return false;
  return createdAt.getTime() < cutoff.getTime();
}

export function filterExpiredCandidates(
  files: Array<{ id: string; objectKey: string; createdAt: Date; deletedAt: Date | null }>,
  cutoff: Date,
): RetentionCandidate[] {
  return files
    .filter((f) => isExpiredAudio(f.createdAt, cutoff, f.deletedAt))
    .map(({ id, objectKey, createdAt }) => ({ id, objectKey, createdAt }));
}
