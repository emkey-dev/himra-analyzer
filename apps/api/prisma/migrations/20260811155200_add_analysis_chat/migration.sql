-- CreateEnum
CREATE TYPE "ChatRole" AS ENUM ('USER', 'ASSISTANT');

-- CreateTable
CREATE TABLE "analysis_chat_messages" (
    "id" UUID NOT NULL,
    "analysisId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "ChatRole" NOT NULL,
    "content" TEXT NOT NULL,
    "claimKind" "ClaimKind",
    "retrievalSources" JSONB,
    "model" TEXT,
    "provider" TEXT,
    "promptVersion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "analysis_chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "analysis_chat_messages_analysisId_createdAt_idx" ON "analysis_chat_messages"("analysisId", "createdAt");

-- CreateIndex
CREATE INDEX "analysis_chat_messages_userId_idx" ON "analysis_chat_messages"("userId");

-- AddForeignKey
ALTER TABLE "analysis_chat_messages" ADD CONSTRAINT "analysis_chat_messages_analysisId_fkey" FOREIGN KEY ("analysisId") REFERENCES "analyses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analysis_chat_messages" ADD CONSTRAINT "analysis_chat_messages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
