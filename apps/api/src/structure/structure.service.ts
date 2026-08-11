import { Injectable } from '@nestjs/common';
import { ClaimKind, Prisma, StructureLabel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { computeStructureFromSignals } from './structure-analyzer';

@Injectable()
export class StructureService {
  constructor(private readonly prisma: PrismaService) {}

  async analyzeForAnalysis(analysisId: string) {
    const analysis = await this.prisma.analysis.findUnique({
      where: { id: analysisId },
      include: {
        audioFeature: true,
        transcript: {
          include: { segments: { orderBy: { index: 'asc' } } },
        },
      },
    });

    await this.prisma.structureFeature.deleteMany({ where: { analysisId } });

    const timeline = Array.isArray(analysis?.audioFeature?.energyTimeline)
      ? (analysis.audioFeature.energyTimeline as Array<{
          t?: unknown;
          energy?: unknown;
        }>)
          .map((point) => ({
            t: typeof point.t === 'number' ? point.t : Number(point.t),
            energy:
              typeof point.energy === 'number'
                ? point.energy
                : Number(point.energy),
          }))
          .filter((point) => Number.isFinite(point.t) && Number.isFinite(point.energy))
      : [];

    const computed = computeStructureFromSignals({
      durationSeconds:
        analysis?.audioFeature?.durationSeconds ??
        analysis?.transcript?.durationSeconds ??
        0,
      energyTimeline: timeline,
      peakStart: analysis?.audioFeature?.peakStart ?? null,
      peakEnd: analysis?.audioFeature?.peakEnd ?? null,
      transcriptSegments: (analysis?.transcript?.segments ?? []).map((s) => ({
        start: s.start,
        end: s.end,
      })),
    });

    return this.prisma.structureFeature.create({
      data: {
        analysisId,
        segmentCount: computed.segmentCount,
        durationSeconds: computed.durationSeconds,
        claimKind: ClaimKind.INTERPRETATION,
        method: 'heuristic-energy-speech-v1',
        segments: {
          create: computed.segments.map((segment) => ({
            analysisId,
            index: segment.index,
            start: segment.start,
            end: segment.end,
            label: segment.label as StructureLabel,
            confidence: segment.confidence,
            meanEnergy: segment.meanEnergy,
            speechDensity: segment.speechDensity,
            claimKind: ClaimKind.INTERPRETATION,
          })),
        },
      },
      include: {
        segments: { orderBy: { index: 'asc' } },
      },
    });
  }

  async getForAnalysis(analysisId: string) {
    return this.prisma.structureFeature.findUnique({
      where: { analysisId },
      include: {
        segments: { orderBy: { index: 'asc' } },
      },
    });
  }

  toPayload(
    feature: Prisma.StructureFeatureGetPayload<{
      include: { segments: true };
    }>,
  ) {
    return {
      id: feature.id,
      analysisId: feature.analysisId,
      segmentCount: feature.segmentCount,
      durationSeconds: feature.durationSeconds,
      claimKind: feature.claimKind,
      method: feature.method,
      segments: feature.segments.map((segment) => ({
        id: segment.id,
        index: segment.index,
        start: segment.start,
        end: segment.end,
        label: segment.label,
        confidence: segment.confidence,
        meanEnergy: segment.meanEnergy,
        speechDensity: segment.speechDensity,
        claimKind: segment.claimKind,
      })),
    };
  }
}
