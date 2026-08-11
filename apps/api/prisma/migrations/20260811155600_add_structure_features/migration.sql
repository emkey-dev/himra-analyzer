-- CreateEnum
CREATE TYPE "StructureLabel" AS ENUM ('INTRO', 'VERSE', 'HOOK', 'BRIDGE', 'OUTRO', 'UNKNOWN');

-- CreateTable
CREATE TABLE "structure_features" (
    "id" UUID NOT NULL,
    "analysisId" UUID NOT NULL,
    "segmentCount" INTEGER NOT NULL DEFAULT 0,
    "durationSeconds" DOUBLE PRECISION,
    "claimKind" "ClaimKind" NOT NULL DEFAULT 'INTERPRETATION',
    "method" TEXT NOT NULL DEFAULT 'heuristic-energy-speech-v1',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "structure_features_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "structure_segments" (
    "id" UUID NOT NULL,
    "structureFeatureId" UUID NOT NULL,
    "analysisId" UUID NOT NULL,
    "index" INTEGER NOT NULL,
    "start" DOUBLE PRECISION NOT NULL,
    "end" DOUBLE PRECISION NOT NULL,
    "label" "StructureLabel" NOT NULL,
    "confidence" DOUBLE PRECISION,
    "meanEnergy" DOUBLE PRECISION,
    "speechDensity" DOUBLE PRECISION,
    "claimKind" "ClaimKind" NOT NULL DEFAULT 'INTERPRETATION',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "structure_segments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "structure_features_analysisId_key" ON "structure_features"("analysisId");

-- CreateIndex
CREATE INDEX "structure_segments_analysisId_idx" ON "structure_segments"("analysisId");

-- CreateIndex
CREATE INDEX "structure_segments_label_idx" ON "structure_segments"("label");

-- CreateIndex
CREATE UNIQUE INDEX "structure_segments_structureFeatureId_index_key" ON "structure_segments"("structureFeatureId", "index");

-- AddForeignKey
ALTER TABLE "structure_features" ADD CONSTRAINT "structure_features_analysisId_fkey" FOREIGN KEY ("analysisId") REFERENCES "analyses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "structure_segments" ADD CONSTRAINT "structure_segments_structureFeatureId_fkey" FOREIGN KEY ("structureFeatureId") REFERENCES "structure_features"("id") ON DELETE CASCADE ON UPDATE CASCADE;
