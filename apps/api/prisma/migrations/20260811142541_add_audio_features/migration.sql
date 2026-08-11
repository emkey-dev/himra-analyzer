-- AlterTable
ALTER TABLE "analyses" ALTER COLUMN "pipelineVersion" SET DEFAULT 'v2-transcription-audio';

-- CreateTable
CREATE TABLE "audio_features" (
    "id" UUID NOT NULL,
    "analysisId" UUID NOT NULL,
    "durationSeconds" DOUBLE PRECISION,
    "sampleRate" INTEGER,
    "bpm" DOUBLE PRECISION,
    "bpmConfidence" DOUBLE PRECISION,
    "keyApproximate" TEXT,
    "mode" TEXT,
    "meanRms" DOUBLE PRECISION,
    "meanEnergy" DOUBLE PRECISION,
    "energyTimeline" JSONB NOT NULL,
    "peakStart" DOUBLE PRECISION,
    "peakEnd" DOUBLE PRECISION,
    "peakScore" DOUBLE PRECISION,
    "spectralCentroidMean" DOUBLE PRECISION,
    "spectralBandwidthMean" DOUBLE PRECISION,
    "zeroCrossingRateMean" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "audio_features_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "audio_features_analysisId_key" ON "audio_features"("analysisId");

-- AddForeignKey
ALTER TABLE "audio_features" ADD CONSTRAINT "audio_features_analysisId_fkey" FOREIGN KEY ("analysisId") REFERENCES "analyses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
