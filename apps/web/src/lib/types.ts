export type RightsStatus =
  | 'USER_OWNED'
  | 'LICENSED'
  | 'AUTHORIZED'
  | 'DEMO'
  | 'UNKNOWN';

export type AnalysisStatus =
  | 'QUEUED'
  | 'PREPROCESSING'
  | 'TRANSCRIBING'
  | 'AUDIO_ANALYZING'
  | 'LANGUAGE_ANALYZING'
  | 'LYRICAL_ANALYZING'
  | 'FLOW_ANALYZING'
  | 'THEME_ANALYZING'
  | 'FINALIZING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export interface PublicUser {
  id: string;
  email: string;
  displayName: string | null;
  role: 'USER' | 'EDITOR' | 'ADMIN';
  onboardingCompletedAt: string | null;
  onboardingIntent: string | null;
  onboardingFocus: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
}

export interface AuthResponse {
  user: PublicUser;
  tokens: AuthTokens;
}

export interface Artist {
  id: string;
  name: string;
  slug: string;
  country: string | null;
  bio: string | null;
}

export interface AudioFileSummary {
  id: string;
  originalFilename: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  durationSeconds: number | null;
}

export interface TrackSummary {
  id: string;
  title: string;
  rightsStatus: RightsStatus;
  durationSeconds: number | null;
  createdAt: string;
  artist: Artist;
  audioFiles: AudioFileSummary[];
  playbackUrl?: string | null;
  /** Analyse catalogue déjà disponible pour cet audio (pas besoin de relancer) */
  existingAnalysisId?: string | null;
}

export interface CatalogEntry {
  id: string;
  status: AnalysisStatus;
  progress: number;
  completedAt: string | null;
  track: {
    id: string;
    title: string;
    durationSeconds: number | null;
    rightsStatus: RightsStatus;
    artist: Pick<Artist, 'id' | 'name' | 'slug'>;
  };
}

export interface PublicAnalysisPreview {
  id: string;
  status: AnalysisStatus;
  progress: number;
  completedAt: string | null;
  track: {
    id: string;
    title: string;
    durationSeconds: number | null;
    rightsStatus: RightsStatus;
    artist: Pick<Artist, 'id' | 'name' | 'slug'>;
  };
  teaser: {
    bpm: number | null;
    bpmConfidence: number | null;
    meanEnergy: number | null;
    keyApproximate: string | null;
    mode: string | null;
    durationSeconds: number | null;
    peakStart: number | null;
    peakEnd: number | null;
    peakScore: number | null;
  } | null;
  lockedSections: string[];
  loginRequiredMessage: string;
}

export interface AnalysisStatusPayload {
  id: string;
  status: AnalysisStatus;
  progress: number;
  currentStep: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
}

export interface TranscriptSegment {
  id: string;
  index: number;
  start: number;
  end: number;
  text: string;
  confidence: number | null;
}

export interface TranscriptPayload {
  id: string;
  analysisId: string;
  language: string | null;
  languageProbability: number | null;
  fullText: string;
  model: string;
  durationSeconds: number | null;
  segments: TranscriptSegment[];
}

export interface EnergyPoint {
  t: number;
  energy: number;
}

export interface EngagementKpis {
  energy: number;
  tonus: number;
  appeal: number;
  replayability: number;
  popularity: number;
  version: string;
  claimKind: 'INTERPRETATION';
  source?: 'heuristic' | 'heuristic+llm';
  rationale?: string | null;
}

export interface AudioFeaturesPayload {
  id: string;
  analysisId: string;
  durationSeconds: number | null;
  sampleRate: number | null;
  bpm: number | null;
  bpmConfidence: number | null;
  keyApproximate: string | null;
  mode: string | null;
  meanRms: number | null;
  meanEnergy: number | null;
  energyTimeline: EnergyPoint[];
  peakStart: number | null;
  peakEnd: number | null;
  peakScore: number | null;
  spectralCentroidMean: number | null;
  spectralBandwidthMean: number | null;
  zeroCrossingRateMean: number | null;
  engagementKpis?: EngagementKpis | null;
}

export type ClaimKind = "FACT" | "INTERPRETATION" | "UNCERTAIN";

export type NouchiDetectionKind = "DETECTED" | "POTENTIAL" | "UNKNOWN";

export interface NouchiLexiconRef {
  id: string;
  term: string;
  glossFr: string | null;
  glossEn: string | null;
  category: string | null;
}

export interface NouchiDetection {
  id: string;
  analysisId: string;
  transcriptSegmentId: string | null;
  start: number;
  end: number;
  surfaceForm: string;
  normalizedForm: string;
  kind: NouchiDetectionKind;
  claimKind: ClaimKind;
  confidence: number | null;
  contextSnippet: string | null;
  lexicon: NouchiLexiconRef | null;
}

export interface NouchiSummary {
  analysisId: string;
  total: number;
  uniqueTerms: number;
  byKind: Record<NouchiDetectionKind, number>;
  detections: NouchiDetection[];
}

export type FlowDensity = 'LOW' | 'MEDIUM' | 'HIGH' | 'BURST';

export type StructureLabel =
  | 'INTRO'
  | 'VERSE'
  | 'HOOK'
  | 'BRIDGE'
  | 'OUTRO'
  | 'UNKNOWN';

export interface FlowSegmentPayload {
  id: string;
  index: number;
  start: number;
  end: number;
  text: string;
  wordCount: number;
  estimatedSyllables: number;
  wordsPerSecond: number;
  syllablesPerSecond: number;
  pauseBeforeSeconds: number | null;
  density: FlowDensity;
  claimKind: ClaimKind;
  transcriptSegmentId: string | null;
}

export interface FlowPayload {
  id: string;
  analysisId: string;
  segmentCount: number;
  meanWordsPerSecond: number | null;
  peakWordsPerSecond: number | null;
  meanSyllablesPerSecond: number | null;
  peakSyllablesPerSecond: number | null;
  meanPauseSeconds: number | null;
  densityDominant: FlowDensity | null;
  claimKind: ClaimKind;
  method: string;
  segments: FlowSegmentPayload[];
}

export interface StructureSegmentPayload {
  id: string;
  index: number;
  start: number;
  end: number;
  label: StructureLabel;
  confidence: number | null;
  meanEnergy: number | null;
  speechDensity: number | null;
  claimKind: ClaimKind;
}

export interface StructurePayload {
  id: string;
  analysisId: string;
  segmentCount: number;
  durationSeconds: number | null;
  claimKind: ClaimKind;
  method: string;
  segments: StructureSegmentPayload[];
}

export interface InsightClaim {
  text: string;
  kind: ClaimKind;
  evidence?: string;
}

export interface InsightRetrievalSource {
  id: string;
  source: string;
  title: string;
  text: string;
  score: number;
}

export interface InsightPayload {
  id: string;
  analysisId: string;
  summary: string;
  claims: InsightClaim[];
  retrievalSources: InsightRetrievalSource[];
  model: string;
  provider: string;
  grounded: boolean;
  claimKind: ClaimKind;
  promptVersion: string;
  createdAt: string;
  updatedAt: string;
}

export type ChatRole = 'USER' | 'ASSISTANT';

export interface ChatMessage {
  id: string;
  analysisId: string;
  userId: string;
  role: ChatRole;
  content: string;
  claimKind: ClaimKind | null;
  retrievalSources: InsightRetrievalSource[];
  model: string | null;
  provider: string | null;
  promptVersion: string | null;
  createdAt: string;
}

export interface ChatAskResponse {
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
}

export interface AdminDashboardMetrics {
  generatedAt: string;
  kpis: {
    usersTotal: number;
    usersNew7d: number;
    tracksTotal: number;
    analysesTotal: number;
    analysesCompleted: number;
    analysesFailed: number;
    analysesActive: number;
    analysesCompleted24h: number;
    analysesCompleted7d: number;
    completionRate: number;
    nouchiTerms: number;
    nouchiDetections: number;
  };
  byStatus: Record<string, number>;
  recentAnalyses: Array<{
    id: string;
    status: string;
    progress: number;
    trackTitle: string;
    requestedBy: string;
    createdAt: string;
    completedAt: string | null;
  }>;
}

export type NouchiLexiconKind = NouchiDetectionKind;

export interface NouchiLexiconEntry {
  id: string;
  term: string;
  normalized: string;
  aliases: string[];
  glossFr: string | null;
  glossEn: string | null;
  category: string | null;
  kind: NouchiLexiconKind;
  notes: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AnalysisSummary {
  id: string;
  status: AnalysisStatus;
  progress: number;
  currentStep: string | null;
  track: {
    id: string;
    title: string;
    artist: Artist;
  };
  createdAt: string;
  reused?: boolean;
  message?: string | null;
}

export interface UploadTrackResponse {
  duplicate: boolean;
  matchType: 'checksum' | 'fingerprint' | null;
  track: TrackSummary;
  analysis: {
    id: string;
    status: AnalysisStatus;
    progress: number;
  } | null;
  message: string;
}

export interface TranscriptCorrection {
  id: string;
  analysisId: string;
  trackId: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  originalFullText: string;
  proposedFullText: string;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  reviewedBy?: {
    id: string;
    email: string;
    displayName: string | null;
  } | null;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}
