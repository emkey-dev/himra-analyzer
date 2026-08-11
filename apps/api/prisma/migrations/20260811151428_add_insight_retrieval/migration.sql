-- AlterTable
ALTER TABLE "ai_insights" ADD COLUMN     "retrievalSources" JSONB,
ALTER COLUMN "promptVersion" SET DEFAULT 'insight-v2-rag';

-- AlterTable
ALTER TABLE "analyses" ALTER COLUMN "pipelineVersion" SET DEFAULT 'v6-transcription-audio-nouchi-flow-insight-rag';
