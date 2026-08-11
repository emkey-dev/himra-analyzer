-- CreateEnum
CREATE TYPE "CorrectionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "audio_files" ADD COLUMN IF NOT EXISTS "chromaprintFingerprint" TEXT,
ADD COLUMN IF NOT EXISTS "fingerprintRaw" TEXT,
ADD COLUMN IF NOT EXISTS "fingerprintDuration" DOUBLE PRECISION;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "audio_files_checksumSha256_idx" ON "audio_files"("checksumSha256");
CREATE INDEX IF NOT EXISTS "audio_files_chromaprintFingerprint_idx" ON "audio_files"("chromaprintFingerprint");

-- CreateTable
CREATE TABLE IF NOT EXISTS "transcript_corrections" (
    "id" UUID NOT NULL,
    "analysisId" UUID NOT NULL,
    "trackId" UUID NOT NULL,
    "submittedById" UUID NOT NULL,
    "status" "CorrectionStatus" NOT NULL DEFAULT 'PENDING',
    "originalFullText" TEXT NOT NULL,
    "proposedFullText" TEXT NOT NULL,
    "reviewNote" TEXT,
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "transcript_corrections_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "transcript_corrections_analysisId_createdAt_idx" ON "transcript_corrections"("analysisId", "createdAt");
CREATE INDEX IF NOT EXISTS "transcript_corrections_trackId_idx" ON "transcript_corrections"("trackId");
CREATE INDEX IF NOT EXISTS "transcript_corrections_submittedById_idx" ON "transcript_corrections"("submittedById");
CREATE INDEX IF NOT EXISTS "transcript_corrections_status_idx" ON "transcript_corrections"("status");

ALTER TABLE "transcript_corrections" DROP CONSTRAINT IF EXISTS "transcript_corrections_analysisId_fkey";
ALTER TABLE "transcript_corrections" ADD CONSTRAINT "transcript_corrections_analysisId_fkey" FOREIGN KEY ("analysisId") REFERENCES "analyses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "transcript_corrections" DROP CONSTRAINT IF EXISTS "transcript_corrections_trackId_fkey";
ALTER TABLE "transcript_corrections" ADD CONSTRAINT "transcript_corrections_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "transcript_corrections" DROP CONSTRAINT IF EXISTS "transcript_corrections_submittedById_fkey";
ALTER TABLE "transcript_corrections" ADD CONSTRAINT "transcript_corrections_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "transcript_corrections" DROP CONSTRAINT IF EXISTS "transcript_corrections_reviewedById_fkey";
ALTER TABLE "transcript_corrections" ADD CONSTRAINT "transcript_corrections_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
