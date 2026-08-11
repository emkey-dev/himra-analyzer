-- CreateEnum
CREATE TYPE "FlowDensity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'BURST');

-- AlterTable
ALTER TABLE "analyses" ALTER COLUMN "pipelineVersion" SET DEFAULT 'v4-transcription-audio-nouchi-flow';

-- CreateTable
CREATE TABLE "flow_features" (
    "id" UUID NOT NULL,
    "analysisId" UUID NOT NULL,
    "segmentCount" INTEGER NOT NULL DEFAULT 0,
    "meanWordsPerSecond" DOUBLE PRECISION,
    "peakWordsPerSecond" DOUBLE PRECISION,
    "meanSyllablesPerSecond" DOUBLE PRECISION,
    "peakSyllablesPerSecond" DOUBLE PRECISION,
    "meanPauseSeconds" DOUBLE PRECISION,
    "densityDominant" "FlowDensity",
    "claimKind" "ClaimKind" NOT NULL DEFAULT 'INTERPRETATION',
    "method" TEXT NOT NULL DEFAULT 'heuristic-v1',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "flow_features_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "flow_segments" (
    "id" UUID NOT NULL,
    "flowFeatureId" UUID NOT NULL,
    "analysisId" UUID NOT NULL,
    "transcriptSegmentId" UUID,
    "index" INTEGER NOT NULL,
    "start" DOUBLE PRECISION NOT NULL,
    "end" DOUBLE PRECISION NOT NULL,
    "text" TEXT NOT NULL,
    "wordCount" INTEGER NOT NULL,
    "estimatedSyllables" INTEGER NOT NULL,
    "wordsPerSecond" DOUBLE PRECISION NOT NULL,
    "syllablesPerSecond" DOUBLE PRECISION NOT NULL,
    "pauseBeforeSeconds" DOUBLE PRECISION,
    "density" "FlowDensity" NOT NULL,
    "claimKind" "ClaimKind" NOT NULL DEFAULT 'INTERPRETATION',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "flow_segments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "flow_features_analysisId_key" ON "flow_features"("analysisId");

-- CreateIndex
CREATE INDEX "flow_segments_analysisId_idx" ON "flow_segments"("analysisId");

-- CreateIndex
CREATE INDEX "flow_segments_transcriptSegmentId_idx" ON "flow_segments"("transcriptSegmentId");

-- CreateIndex
CREATE INDEX "flow_segments_density_idx" ON "flow_segments"("density");

-- CreateIndex
CREATE UNIQUE INDEX "flow_segments_flowFeatureId_index_key" ON "flow_segments"("flowFeatureId", "index");

-- AddForeignKey
ALTER TABLE "flow_features" ADD CONSTRAINT "flow_features_analysisId_fkey" FOREIGN KEY ("analysisId") REFERENCES "analyses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "flow_segments" ADD CONSTRAINT "flow_segments_flowFeatureId_fkey" FOREIGN KEY ("flowFeatureId") REFERENCES "flow_features"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "flow_segments" ADD CONSTRAINT "flow_segments_transcriptSegmentId_fkey" FOREIGN KEY ("transcriptSegmentId") REFERENCES "transcript_segments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
