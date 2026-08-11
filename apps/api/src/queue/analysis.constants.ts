export const ANALYSIS_QUEUE = 'analysis';
export const ANALYSIS_JOB_ANALYZE = 'analyze-track';

/** @deprecated kept for reading old jobs; new jobs use ANALYSIS_JOB_ANALYZE */
export const ANALYSIS_JOB_TRANSCRIBE = 'transcribe-track';

export interface AnalysisJobPayload {
  analysisId: string;
  trackId: string;
  userId: string;
}
