-- AlterTable
ALTER TABLE "analyses" ALTER COLUMN "pipelineVersion" SET DEFAULT 'v7-transcription-audio-nouchi-flow-structure-insight-rag';

-- AlterTable
ALTER TABLE "audio_features" ADD COLUMN     "engagementKpis" JSONB;
