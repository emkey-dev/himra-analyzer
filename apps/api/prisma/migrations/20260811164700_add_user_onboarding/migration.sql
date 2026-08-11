-- AlterTable
ALTER TABLE "users" ADD COLUMN "onboardingCompletedAt" TIMESTAMP(3),
ADD COLUMN "onboardingIntent" TEXT,
ADD COLUMN "onboardingFocus" TEXT;
