-- AlterTable
ALTER TABLE "analyses" ALTER COLUMN "pipelineVersion" SET DEFAULT 'v5-transcription-audio-nouchi-flow-insight';

-- CreateTable
CREATE TABLE "ai_insights" (
    "id" UUID NOT NULL,
    "analysisId" UUID NOT NULL,
    "summary" TEXT NOT NULL,
    "claims" JSONB NOT NULL,
    "model" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'template',
    "grounded" BOOLEAN NOT NULL DEFAULT true,
    "claimKind" "ClaimKind" NOT NULL DEFAULT 'INTERPRETATION',
    "promptVersion" TEXT NOT NULL DEFAULT 'insight-v1',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_insights_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ai_insights_analysisId_key" ON "ai_insights"("analysisId");

-- AddForeignKey
ALTER TABLE "ai_insights" ADD CONSTRAINT "ai_insights_analysisId_fkey" FOREIGN KEY ("analysisId") REFERENCES "analyses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
