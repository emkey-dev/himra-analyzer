import {
  BadRequestException,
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
import {
  alignPhrasesToTimeline,
  formatLyricsFullText,
  isCollapsedSegments,
  splitLyricsIntoPhrases,
} from '../corrections/lyrics-lines';
import { EngagementService } from './engagement.service';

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
    private readonly engagement: EngagementService,
    @InjectQueue(ANALYSIS_QUEUE) private readonly analysisQueue: Queue,
  ) {}

  /**
   * Canonical completed analysis for an audio identity (track / checksum / fingerprint).
   * Shared catalogue — no need to re-run the pipeline.
   */
  async findCanonicalCompleted(opts: {
    trackId?: string;
    checksumSha256?: string | null;
    chromaprintFingerprint?: string | null;
  }) {
    const include = {
      track: { include: { artist: true } },
      jobs: true,
    } as const;

    if (opts.trackId) {
      const onTrack = await this.prisma.analysis.findFirst({
        where: { trackId: opts.trackId, status: AnalysisStatus.COMPLETED },
        orderBy: { completedAt: 'desc' },
        include,
      });
      if (onTrack) {
        return onTrack;
      }
    }

    if (opts.checksumSha256) {
      const byChecksum = await this.prisma.analysis.findFirst({
        where: {
          status: AnalysisStatus.COMPLETED,
          track: {
            audioFiles: {
              some: {
                checksumSha256: opts.checksumSha256,
                deletedAt: null,
              },
            },
          },
        },
        orderBy: { completedAt: 'desc' },
        include,
      });
      if (byChecksum) {
        return byChecksum;
      }
    }

    if (opts.chromaprintFingerprint) {
      return this.prisma.analysis.findFirst({
        where: {
          status: AnalysisStatus.COMPLETED,
          track: {
            audioFiles: {
              some: {
                chromaprintFingerprint: opts.chromaprintFingerprint,
                deletedAt: null,
              },
            },
          },
        },
        orderBy: { completedAt: 'desc' },
        include,
      });
    }

    return null;
  }

  async create(userId: string, dto: CreateAnalysisDto) {
    await this.tracks.assertOwned(userId, dto.trackId);

    const audioFile = await this.prisma.audioFile.findFirst({
      where: { trackId: dto.trackId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!audioFile) {
      throw new BadRequestException('Morceau sans fichier audio');
    }

    const existingCompleted = await this.findCanonicalCompleted({
      trackId: dto.trackId,
      checksumSha256: audioFile.checksumSha256,
      chromaprintFingerprint: audioFile.chromaprintFingerprint,
    });
    if (existingCompleted) {
      return {
        ...existingCompleted,
        reused: true,
        message:
          'Cette chanson est déjà analysée — résultats du catalogue (pas de nouvelle analyse).',
      };
    }

    const existingActive = await this.prisma.analysis.findFirst({
      where: {
        trackId: dto.trackId,
        status: { in: ACTIVE_STATUSES },
      },
    });
    if (existingActive) {
      return {
        ...(await this.prisma.analysis.findFirstOrThrow({
          where: { id: existingActive.id },
          include: {
            jobs: true,
            track: { include: { artist: true } },
          },
        })),
        reused: true,
        message: 'Une analyse est déjà en cours — résultats dès qu’elle sera prête.',
      };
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

    return { ...analysis, reused: false, message: null };
  }

  /** Catalogue partagé : une entrée par identité audio (checksum / empreinte). */
  async listCatalog() {
    const rows = await this.prisma.analysis.findMany({
      where: { status: AnalysisStatus.COMPLETED },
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
      },
      orderBy: { completedAt: 'desc' },
      take: 400,
    });

    const seen = new Set<string>();
    const catalog: Array<{
      id: string;
      status: AnalysisStatus;
      progress: number;
      completedAt: Date | null;
      track: {
        id: string;
        title: string;
        durationSeconds: number | null;
        rightsStatus: string;
        artist: { id: string; name: string; slug: string };
      };
    }> = [];

    for (const row of rows) {
      const audio = row.track.audioFiles[0];
      const key =
        audio?.chromaprintFingerprint ||
        audio?.checksumSha256 ||
        row.trackId;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      catalog.push({
        id: row.id,
        status: row.status,
        progress: row.progress,
        completedAt: row.completedAt,
        track: {
          id: row.track.id,
          title: row.track.title,
          durationSeconds: row.track.durationSeconds,
          rightsStatus: row.track.rightsStatus,
          artist: {
            id: row.track.artist.id,
            name: row.track.artist.name,
            slug: row.track.artist.slug,
          },
        },
      });
    }

    return catalog;
  }

  /**
   * Owner can always read; any authenticated user can read COMPLETED catalogue entries.
   */
  private readableWhere(userId: string, analysisId: string) {
    return {
      id: analysisId,
      OR: [
        { requestedById: userId },
        { status: AnalysisStatus.COMPLETED },
      ],
    };
  }

  async getForUser(userId: string, analysisId: string) {
    const analysis = await this.prisma.analysis.findFirst({
      where: this.readableWhere(userId, analysisId),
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
      throw new NotFoundException('Analyse introuvable');
    }

    const audioFile = analysis.track.audioFiles[0];
    const playbackUrl = audioFile
      ? await this.storage.getSignedGetUrl(audioFile.objectKey, 3600)
      : null;

    return {
      ...analysis,
      playbackUrl,
      audioStreamPath: `/api/v1/analyses/${analysis.id}/audio`,
    };
  }

  async getAudioForUser(userId: string, analysisId: string) {
    const analysis = await this.prisma.analysis.findFirst({
      where: this.readableWhere(userId, analysisId),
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
      throw new NotFoundException('Analyse introuvable');
    }

    const audioFile = analysis.track.audioFiles[0];
    if (!audioFile) {
      throw new NotFoundException('Fichier audio introuvable');
    }

    const object = await this.storage.getObjectBuffer(audioFile.objectKey);
    return {
      ...object,
      filename: audioFile.originalFilename,
    };
  }

  async getStatus(userId: string, analysisId: string) {
    const analysis = await this.prisma.analysis.findFirst({
      where: this.readableWhere(userId, analysisId),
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
      throw new NotFoundException('Analyse introuvable');
    }
    return analysis;
  }

  async getTranscript(userId: string, analysisId: string) {
    await this.getStatus(userId, analysisId);
    let transcript = await this.prisma.transcript.findUnique({
      where: { analysisId },
      include: {
        segments: { orderBy: { index: 'asc' } },
      },
    });
    if (!transcript) {
      throw new NotFoundException('Transcription indisponible');
    }

    const phrases = splitLyricsIntoPhrases(
      formatLyricsFullText(transcript.fullText),
    );
    if (isCollapsedSegments(transcript.segments, phrases.length)) {
      const rebuilt = alignPhrasesToTimeline(
        phrases,
        transcript.segments,
        transcript.durationSeconds,
      );
      await this.prisma.$transaction(async (tx) => {
        await tx.transcript.update({
          where: { id: transcript!.id },
          data: { fullText: phrases.join('\n') },
        });
        await tx.transcriptSegment.deleteMany({
          where: { transcriptId: transcript!.id },
        });
        if (rebuilt.length > 0) {
          await tx.transcriptSegment.createMany({
            data: rebuilt.map((phrase) => ({
              transcriptId: transcript!.id,
              index: phrase.index,
              start: phrase.start,
              end: phrase.end,
              text: phrase.text,
              confidence: null,
            })),
          });
        }
      });

      try {
        await this.flow.analyzeForAnalysis(analysisId);
      } catch {
        // ignore — transcript repair is primary
      }
      try {
        await this.nouchi.detectForAnalysis(analysisId);
      } catch {
        // ignore
      }

      transcript = await this.prisma.transcript.findUnique({
        where: { analysisId },
        include: {
          segments: { orderBy: { index: 'asc' } },
        },
      });
      if (!transcript) {
        throw new NotFoundException('Transcription indisponible');
      }
    }

    return {
      ...transcript,
      fullText: formatLyricsFullText(transcript.fullText),
    };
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

    const flow = await this.prisma.flowFeature.findUnique({
      where: { analysisId },
      select: { meanWordsPerSecond: true, densityDominant: true },
    });

    const engagement = this.engagement.resolveForFeatures({
      ...features,
      energyTimeline: timeline,
      meanWordsPerSecond: flow?.meanWordsPerSecond ?? null,
      densityDominant: flow?.densityDominant ?? null,
    });

    return {
      ...features,
      energyTimeline: timeline,
      engagementKpis: engagement,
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

  /** Aperçu catalogue public (sans audio ni paroles). */
  async getPublicPreview(analysisId: string) {
    const analysis = await this.prisma.analysis.findFirst({
      where: { id: analysisId, status: AnalysisStatus.COMPLETED },
      include: {
        track: {
          include: {
            artist: {
              select: { id: true, name: true, slug: true },
            },
          },
        },
        audioFeature: {
          select: {
            bpm: true,
            bpmConfidence: true,
            meanEnergy: true,
            keyApproximate: true,
            mode: true,
            durationSeconds: true,
            peakStart: true,
            peakEnd: true,
            peakScore: true,
          },
        },
      },
    });
    if (!analysis) {
      throw new NotFoundException('Analyse introuvable dans le catalogue');
    }

    return {
      id: analysis.id,
      status: analysis.status,
      progress: analysis.progress,
      completedAt: analysis.completedAt,
      track: {
        id: analysis.track.id,
        title: analysis.track.title,
        durationSeconds: analysis.track.durationSeconds,
        rightsStatus: analysis.track.rightsStatus,
        artist: analysis.track.artist,
      },
      teaser: analysis.audioFeature,
      lockedSections: [
        'lecture_synchronisee',
        'paroles_synchronisees',
        'paroles_completes',
        'corrections',
        'ask_ai',
        'nouchi',
        'flow',
        'structure',
        'insight',
      ],
      loginRequiredMessage:
        'Connectez-vous pour accéder aux paroles, à la lecture synchronisée et aux analyses détaillées.',
    };
  }
}
