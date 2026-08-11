import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { AnalysisStatus } from '@prisma/client';
import { Queue } from 'bullmq';
import { NouchiService } from '../nouchi/nouchi.service';
import { FlowService } from '../flow/flow.service';
import { InsightService } from '../insight/insight.service';
import { ChatService } from '../chat/chat.service';
import { StructureService } from '../structure/structure.service';
import { PrismaService } from '../prisma/prisma.service';
import { TracksService } from '../tracks/tracks.service';
import { StorageService } from '../storage/storage.service';
import {
  ANALYSIS_JOB_ANALYZE,
  ANALYSIS_QUEUE,
  type AnalysisJobPayload,
} from '../queue/analysis.constants';
import type { CreateAnalysisDto } from './dto/analyses.schemas';

const ACTIVE_STATUSES: AnalysisStatus[] = [
  AnalysisStatus.QUEUED,
  AnalysisStatus.PREPROCESSING,
  AnalysisStatus.TRANSCRIBING,
  AnalysisStatus.AUDIO_ANALYZING,
  AnalysisStatus.LANGUAGE_ANALYZING,
  AnalysisStatus.LYRICAL_ANALYZING,
  AnalysisStatus.FLOW_ANALYZING,
  AnalysisStatus.THEME_ANALYZING,
  AnalysisStatus.FINALIZING,
];

@Injectable()
export class AnalysesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tracks: TracksService,
    private readonly storage: StorageService,
    private readonly nouchi: NouchiService,
    private readonly flow: FlowService,
    private readonly structure: StructureService,
    private readonly insight: InsightService,
    private readonly chat: ChatService,
    @InjectQueue(ANALYSIS_QUEUE) private readonly analysisQueue: Queue,
  ) {}

  async create(userId: string, dto: CreateAnalysisDto) {
    await this.tracks.assertOwned(userId, dto.trackId);

    const audioFile = await this.prisma.audioFile.findFirst({
      where: { trackId: dto.trackId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!audioFile) {
      throw new BadRequestException('Track has no audio file');
    }

    const existingActive = await this.prisma.analysis.findFirst({
      where: {
        trackId: dto.trackId,
        requestedById: userId,
        status: { in: ACTIVE_STATUSES },
      },
    });
    if (existingActive) {
      throw new ConflictException('An analysis is already running for this track');
    }

    const analysis = await this.prisma.analysis.create({
      data: {
        trackId: dto.trackId,
        requestedById: userId,
        status: AnalysisStatus.QUEUED,
        progress: 0,
        currentStep: 'queued',
        jobs: {
          create: {
            step: ANALYSIS_JOB_ANALYZE,
            status: 'waiting',
          },
        },
      },
      include: {
        jobs: true,
        track: {
          include: { artist: true },
        },
      },
    });

    const payload: AnalysisJobPayload = {
      analysisId: analysis.id,
      trackId: dto.trackId,
      userId,
    };

    const job = await this.analysisQueue.add(ANALYSIS_JOB_ANALYZE, payload, {
      jobId: analysis.id,
      attempts: 2,
      backoff: { type: 'exponential', delay: 3000 },
      removeOnComplete: 100,
      removeOnFail: 100,
    });

    const analysisJob = analysis.jobs[0];
    if (analysisJob) {
      await this.prisma.analysisJob.update({
        where: { id: analysisJob.id },
        data: { bullJobId: String(job.id) },
      });
    }

    return analysis;
  }

  async getForUser(userId: string, analysisId: string) {
    const analysis = await this.prisma.analysis.findFirst({
      where: { id: analysisId, requestedById: userId },
      include: {
        track: {
          include: {
            artist: true,
            audioFiles: {
              where: { deletedAt: null },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
        jobs: true,
        transcript: {
          include: {
            segments: { orderBy: { index: 'asc' } },
          },
        },
        audioFeature: true,
        languageSegments: {
          include: {
            lexicon: {
              select: {
                id: true,
                term: true,
                glossFr: true,
                glossEn: true,
                category: true,
              },
            },
          },
          orderBy: { start: 'asc' },
        },
        flowFeature: {
          include: {
            segments: { orderBy: { index: 'asc' } },
          },
        },
        insight: true,
      },
    });
    if (!analysis) {
      throw new NotFoundException('Analysis not found');
    }

    const audioFile = analysis.track.audioFiles[0];
    const playbackUrl = audioFile
      ? await this.storage.getSignedGetUrl(audioFile.objectKey, 3600)
      : null;

    return {
      ...analysis,
      playbackUrl,
      // Same-origin authenticated stream (preferred by web player to avoid MinIO CORS)
      audioStreamPath: `/api/v1/analyses/${analysis.id}/audio`,
    };
  }

  async getAudioForUser(userId: string, analysisId: string) {
    const analysis = await this.prisma.analysis.findFirst({
      where: { id: analysisId, requestedById: userId },
      include: {
        track: {
          include: {
            audioFiles: {
              where: { deletedAt: null },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
      },
    });
    if (!analysis) {
      throw new NotFoundException('Analysis not found');
    }

    const audioFile = analysis.track.audioFiles[0];
    if (!audioFile) {
      throw new NotFoundException('Audio file not found');
    }

    const object = await this.storage.getObjectBuffer(audioFile.objectKey);
    return {
      ...object,
      filename: audioFile.originalFilename,
    };
  }

  async getStatus(userId: string, analysisId: string) {
    const analysis = await this.prisma.analysis.findFirst({
      where: { id: analysisId, requestedById: userId },
      select: {
        id: true,
        status: true,
        progress: true,
        currentStep: true,
        errorCode: true,
        errorMessage: true,
        startedAt: true,
        completedAt: true,
        updatedAt: true,
      },
    });
    if (!analysis) {
      throw new NotFoundException('Analysis not found');
    }
    return analysis;
  }

  async getTranscript(userId: string, analysisId: string) {
    await this.getStatus(userId, analysisId);
    const transcript = await this.prisma.transcript.findUnique({
      where: { analysisId },
      include: {
        segments: { orderBy: { index: 'asc' } },
      },
    });
    if (!transcript) {
      throw new NotFoundException('Transcript not ready');
    }
    return transcript;
  }

  async getAudioFeatures(userId: string, analysisId: string) {
    await this.getStatus(userId, analysisId);
    const features = await this.prisma.audioFeature.findUnique({
      where: { analysisId },
    });
    if (!features) {
      throw new NotFoundException('Audio features not ready');
    }

    const timeline = Array.isArray(features.energyTimeline)
      ? features.energyTimeline
      : [];

    return {
      ...features,
      energyTimeline: timeline,
    };
  }

  async getNouchi(userId: string, analysisId: string) {
    const status = await this.getStatus(userId, analysisId);
    if (status.status === AnalysisStatus.COMPLETED) {
      const existing = await this.nouchi.listForAnalysis(analysisId);
      if (existing.length === 0) {
        // Backfill older analyses completed before the Nouchi pipeline step
        await this.nouchi.detectForAnalysis(analysisId);
      }
    }
    return this.nouchi.summaryForAnalysis(analysisId);
  }

  async getFlow(userId: string, analysisId: string) {
    const status = await this.getStatus(userId, analysisId);
    let feature = await this.flow.getForAnalysis(analysisId);
    if (!feature && status.status === AnalysisStatus.COMPLETED) {
      feature = await this.flow.analyzeForAnalysis(analysisId);
    }
    if (!feature) {
      throw new NotFoundException('Flow features not ready');
    }
    return this.flow.toPayload(feature);
  }

  async getStructure(userId: string, analysisId: string) {
    const status = await this.getStatus(userId, analysisId);
    let feature = await this.structure.getForAnalysis(analysisId);
    if (!feature && status.status === AnalysisStatus.COMPLETED) {
      feature = await this.structure.analyzeForAnalysis(analysisId);
    }
    if (!feature) {
      throw new NotFoundException('Structure features not ready');
    }
    return this.structure.toPayload(feature);
  }

  async getInsight(userId: string, analysisId: string) {
    const status = await this.getStatus(userId, analysisId);
    let insight = await this.insight.getForAnalysis(analysisId);
    const needsRagUpgrade =
      !insight ||
      insight.promptVersion !== 'insight-v2-rag' ||
      insight.retrievalSources == null;

    if (needsRagUpgrade && status.status === AnalysisStatus.COMPLETED) {
      const nouchiExisting = await this.nouchi.listForAnalysis(analysisId);
      if (nouchiExisting.length === 0) {
        await this.nouchi.detectForAnalysis(analysisId);
      }
      const flowExisting = await this.flow.getForAnalysis(analysisId);
      if (!flowExisting) {
        await this.flow.analyzeForAnalysis(analysisId);
      }
      insight = await this.insight.generateForAnalysis(analysisId);
    }
    if (!insight) {
      throw new NotFoundException('Insight not ready');
    }
    return this.insight.toPayload(insight);
  }

  listChat(userId: string, analysisId: string) {
    return this.chat.listForUser(userId, analysisId);
  }

  askChat(userId: string, analysisId: string, message: string) {
    return this.chat.ask(userId, analysisId, message);
  }

  clearChat(userId: string, analysisId: string) {
    return this.chat.clearForUser(userId, analysisId);
  }

  async listForUser(userId: string) {
    return this.prisma.analysis.findMany({
      where: { requestedById: userId },
      include: {
        track: { include: { artist: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
