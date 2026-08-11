import type {
  AnalysisStatus,
  Artist,
  AudioFeaturesPayload,
  AudioFileSummary,
  TranscriptPayload,
} from './types';

export interface AnalysisDetail {
  id: string;
  status: AnalysisStatus;
  progress: number;
  currentStep: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  playbackUrl: string | null;
  audioStreamPath: string;
  track: {
    id: string;
    title: string;
    durationSeconds: number | null;
    artist: Artist;
    audioFiles: AudioFileSummary[];
  };
  transcript: TranscriptPayload | null;
  audioFeature: AudioFeaturesPayload | null;
  createdAt: string;
  completedAt: string | null;
}
