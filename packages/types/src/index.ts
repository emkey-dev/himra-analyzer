/**
 * Shared domain types — Phase 0 foundation.
 * Expand as API contracts stabilize (do not couple to Prisma models directly).
 */

export type Uuid = string;

export type RightsStatus =
  | "USER_OWNED"
  | "LICENSED"
  | "AUTHORIZED"
  | "DEMO"
  | "UNKNOWN";

export type AnalysisStatus =
  | "QUEUED"
  | "PREPROCESSING"
  | "TRANSCRIBING"
  | "AUDIO_ANALYZING"
  | "LANGUAGE_ANALYZING"
  | "LYRICAL_ANALYZING"
  | "FLOW_ANALYZING"
  | "THEME_ANALYZING"
  | "FINALIZING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type ClaimKind = "FACT" | "INTERPRETATION" | "UNCERTAIN";

export type NouchiDetectionKind = "DETECTED" | "POTENTIAL" | "UNKNOWN";

export type FlowDensity = "LOW" | "MEDIUM" | "HIGH" | "BURST";

export type StructureLabel =
  | "INTRO"
  | "VERSE"
  | "HOOK"
  | "BRIDGE"
  | "OUTRO"
  | "UNKNOWN";

export type UserRole = "USER" | "EDITOR" | "ADMIN";

export interface AnalysisProgress {
  status: AnalysisStatus;
  progress: number; // 0–100
  currentStep?: string;
  errorCode?: string;
  errorMessage?: string;
}

export interface IntensityPeak {
  start: number;
  end: number;
  score: number;
}
