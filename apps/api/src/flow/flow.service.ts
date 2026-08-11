import { Injectable } from '@nestjs/common';
import { ClaimKind, FlowDensity, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { computeFlowFromSegments } from './flow-analyzer';

@Injectable()
export class FlowService {
  constructor(private readonly prisma: PrismaService) {}

  async analyzeForAnalysis(analysisId: string) {
    const transcript = await this.prisma.transcript.findUnique({
      where: { analysisId },
      include: {
        segments: { orderBy: { index: 'asc' } },
      },
    });

    await this.prisma.flowFeature.deleteMany({ where: { analysisId } });

    const computed = computeFlowFromSegments(
      (transcript?.segments ?? []).map((segment) => ({
        id: segment.id,
        index: segment.index,
        start: segment.start,
        end: segment.end,
        text: segment.text,
      })),
    );

    const densityDominant = computed.densityDominant as FlowDensity | null;

    const feature = await this.prisma.flowFeature.create({
      data: {
        analysisId,
        segmentCount: computed.segmentCount,
        meanWordsPerSecond: computed.meanWordsPerSecond,
        peakWordsPerSecond: computed.peakWordsPerSecond,
        meanSyllablesPerSecond: computed.meanSyllablesPerSecond,
        peakSyllablesPerSecond: computed.peakSyllablesPerSecond,
        meanPauseSeconds: computed.meanPauseSeconds,
        densityDominant,
        claimKind: ClaimKind.INTERPRETATION,
        method: 'heuristic-v1',
        segments: {
          create: computed.segments.map((segment) => ({
            analysisId,
            transcriptSegmentId: segment.transcriptSegmentId,
            index: segment.index,
            start: segment.start,
            end: segment.end,
            text: segment.text,
            wordCount: segment.wordCount,
            estimatedSyllables: segment.estimatedSyllables,
            wordsPerSecond: segment.wordsPerSecond,
            syllablesPerSecond: segment.syllablesPerSecond,
            pauseBeforeSeconds: segment.pauseBeforeSeconds,
            density: segment.density as FlowDensity,
            claimKind: ClaimKind.INTERPRETATION,
          })),
        },
      },
      include: {
        segments: { orderBy: { index: 'asc' } },
      },
    });

    return feature;
  }

  async getForAnalysis(analysisId: string) {
    return this.prisma.flowFeature.findUnique({
      where: { analysisId },
      include: {
        segments: { orderBy: { index: 'asc' } },
      },
    });
  }

  toPayload(feature: Prisma.FlowFeatureGetPayload<{
    include: { segments: true };
  }>) {
    return {
      id: feature.id,
      analysisId: feature.analysisId,
      segmentCount: feature.segmentCount,
      meanWordsPerSecond: feature.meanWordsPerSecond,
      peakWordsPerSecond: feature.peakWordsPerSecond,
      meanSyllablesPerSecond: feature.meanSyllablesPerSecond,
      peakSyllablesPerSecond: feature.peakSyllablesPerSecond,
      meanPauseSeconds: feature.meanPauseSeconds,
      densityDominant: feature.densityDominant,
      claimKind: feature.claimKind,
      method: feature.method,
      segments: feature.segments.map((segment) => ({
        id: segment.id,
        index: segment.index,
        start: segment.start,
        end: segment.end,
        text: segment.text,
        wordCount: segment.wordCount,
        estimatedSyllables: segment.estimatedSyllables,
        wordsPerSecond: segment.wordsPerSecond,
        syllablesPerSecond: segment.syllablesPerSecond,
        pauseBeforeSeconds: segment.pauseBeforeSeconds,
        density: segment.density,
        claimKind: segment.claimKind,
        transcriptSegmentId: segment.transcriptSegmentId,
      })),
    };
  }
}
