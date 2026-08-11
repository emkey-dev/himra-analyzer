-- CreateEnum
CREATE TYPE "NouchiDetectionKind" AS ENUM ('DETECTED', 'POTENTIAL', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ClaimKind" AS ENUM ('FACT', 'INTERPRETATION', 'UNCERTAIN');

-- AlterTable
ALTER TABLE "analyses" ALTER COLUMN "pipelineVersion" SET DEFAULT 'v3-transcription-audio-nouchi';

-- CreateTable
CREATE TABLE "nouchi_lexicon" (
    "id" UUID NOT NULL,
    "term" TEXT NOT NULL,
    "normalized" TEXT NOT NULL,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "glossFr" TEXT,
    "glossEn" TEXT,
    "category" TEXT,
    "kind" "NouchiDetectionKind" NOT NULL DEFAULT 'DETECTED',
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "nouchi_lexicon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "language_segments" (
    "id" UUID NOT NULL,
    "analysisId" UUID NOT NULL,
    "transcriptSegmentId" UUID,
    "lexiconId" UUID,
    "start" DOUBLE PRECISION NOT NULL,
    "end" DOUBLE PRECISION NOT NULL,
    "surfaceForm" TEXT NOT NULL,
    "normalizedForm" TEXT NOT NULL,
    "kind" "NouchiDetectionKind" NOT NULL,
    "claimKind" "ClaimKind" NOT NULL DEFAULT 'FACT',
    "confidence" DOUBLE PRECISION,
    "contextSnippet" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "language_segments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "nouchi_lexicon_active_idx" ON "nouchi_lexicon"("active");

-- CreateIndex
CREATE UNIQUE INDEX "nouchi_lexicon_normalized_key" ON "nouchi_lexicon"("normalized");

-- CreateIndex
CREATE INDEX "language_segments_analysisId_idx" ON "language_segments"("analysisId");

-- CreateIndex
CREATE INDEX "language_segments_transcriptSegmentId_idx" ON "language_segments"("transcriptSegmentId");

-- CreateIndex
CREATE INDEX "language_segments_lexiconId_idx" ON "language_segments"("lexiconId");

-- CreateIndex
CREATE INDEX "language_segments_kind_idx" ON "language_segments"("kind");

-- AddForeignKey
ALTER TABLE "language_segments" ADD CONSTRAINT "language_segments_analysisId_fkey" FOREIGN KEY ("analysisId") REFERENCES "analyses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "language_segments" ADD CONSTRAINT "language_segments_transcriptSegmentId_fkey" FOREIGN KEY ("transcriptSegmentId") REFERENCES "transcript_segments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "language_segments" ADD CONSTRAINT "language_segments_lexiconId_fkey" FOREIGN KEY ("lexiconId") REFERENCES "nouchi_lexicon"("id") ON DELETE SET NULL ON UPDATE CASCADE;
