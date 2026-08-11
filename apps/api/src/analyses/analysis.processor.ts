import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { AnalysisStatus, Prisma } from '@prisma/client';
import { Job } from 'bullmq';
import { AiClientService } from '../ai/ai-client.service';
import { FlowService } from '../flow/flow.service';
import { InsightService } from '../insight/insight.service';
import { NouchiService } from '../nouchi/nouchi.service';
import { StructureService } from '../structure/structure.service';
import { PrismaService } from '../prisma/prisma.service';
import { EngagementService } from './engagement.service';
import { LyricsEnrichmentService } from './lyrics-enrichment.service';
import {
  ANALYSIS_JOB_ANALYZE,
  ANALYSIS_JOB_TRANSCRIBE,
  ANALYSIS_QUEUE,
  type AnalysisJobPayload,
} from '../queue/analysis.constants';

@Processor(ANALYSIS_QUEUE)
export class AnalysisProcessor extends WorkerHost {
  private readonly logger = new Logger(AnalysisProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiClient: AiClientService,
    private readonly nouchi: NouchiService,
    private readonly flow: FlowService,
    private readonly structure: StructureService,
    private readonly insight: InsightService,
    private readonly engagement: EngagementService,
    private readonly lyricsEnrichment: LyricsEnrichmentService,
  ) {
    super();
  }

  async process(job: Job<AnalysisJobPayload>): Promise<void> {
    if (
      job.name !== ANALYSIS_JOB_ANALYZE &&
      job.name !== ANALYSIS_JOB_TRANSCRIBE
    ) {
      this.logger.warn(`Unknown job name: ${job.name}`);
      return;
    }

    const { analysisId } = job.data;
    this.logger.log(`Processing analysis ${analysisId}`);

    try {
      await this.updateAnalysis(analysisId, {
        status: AnalysisStatus.PREPROCESSING,
        progress: 8,
        currentStep: 'preprocessing',
        startedAt: new Date(),
        errorCode: null,
        errorMessage: null,
      });

      const analysis = await this.prisma.analysis.findUnique({
        where: { id: analysisId },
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
        throw new Error('Analysis not found');
      }

      const audio = analysis.track.audioFiles[0];
      if (!audio) {
        throw new Error('Audio file missing');
      }

      await this.prisma.analysisJob.updateMany({
        where: {
          analysisId,
          step: { in: [ANALYSIS_JOB_ANALYZE, ANALYSIS_JOB_TRANSCRIBE] },
        },
        data: {
          status: 'active',
          attempts: { increment: 1 },
          bullJobId: String(job.id),
        },
      });

      await this.updateAnalysis(analysisId, {
        status: AnalysisStatus.TRANSCRIBING,
        progress: 30,
        currentStep: 'transcribing',
      });

      const transcriptResult = await this.aiClient.transcribe({
        analysis_id: analysisId,
        bucket: audio.bucket,
        object_key: audio.objectKey,
        language: 'fr',
      });

      const enriched = await this.lyricsEnrichment.enrichForAnalysis(
        analysisId,
        {
          language: transcriptResult.language,
          languageProbability: transcriptResult.language_probability,
          fullText: transcriptResult.full_text,
          model: transcriptResult.model,
          durationSeconds: transcriptResult.duration_seconds,
          segments: transcriptResult.segments.map((segment) => ({
            index: segment.index,
            start: segment.start,
            end: segment.end,
            text: segment.text,
            confidence: segment.confidence,
          })),
        },
      );

      await this.prisma.transcript.upsert({
        where: { analysisId },
        create: {
          analysisId,
          language: transcriptResult.language,
          languageProbability: transcriptResult.language_probability,
          fullText: enriched.fullText,
          model: enriched.model,
          durationSeconds: transcriptResult.duration_seconds,
          segments: {
            create: enriched.segments.map((segment) => ({
              index: segment.index,
              start: segment.start,
              end: segment.end,
              text: segment.text,
              confidence: segment.confidence,
            })),
          },
        },
        update: {
          language: transcriptResult.language,
          languageProbability: transcriptResult.language_probability,
          fullText: enriched.fullText,
          model: enriched.model,
          durationSeconds: transcriptResult.duration_seconds,
          segments: {
            deleteMany: {},
            create: enriched.segments.map((segment) => ({
              index: segment.index,
              start: segment.start,
              end: segment.end,
              text: segment.text,
              confidence: segment.confidence,
            })),
          },
        },
      });

      if (enriched.enriched) {
        this.logger.log(`Transcript for ${analysisId} enriched via LLM`);
      }
      await this.updateAnalysis(analysisId, {
        status: AnalysisStatus.AUDIO_ANALYZING,
        progress: 65,
        currentStep: 'audio_analyzing',
      });

      const features = await this.aiClient.extractAudioFeatures({
        analysis_id: analysisId,
        bucket: audio.bucket,
        object_key: audio.objectKey,
      });

      const energyTimeline = features.energy_timeline as unknown as Prisma.InputJsonValue;
      const engagementKpis = {
        energy: features.engagement?.energy ?? features.mean_energy,
        tonus: features.engagement?.tonus ?? features.mean_energy,
        appeal: features.engagement?.appeal ?? features.mean_energy,
        replayability:
          features.engagement?.replayability ?? features.mean_energy,
        popularity:
          features.engagement?.popularity ?? features.mean_energy,
        version: features.engagement?.version ?? 'engagement-heuristic-v2',
        claimKind: 'INTERPRETATION' as const,
        source: 'heuristic' as const,
      };

      await this.prisma.audioFeature.upsert({
        where: { analysisId },
        create: {
          analysisId,
          durationSeconds: features.duration_seconds,
          sampleRate: features.sample_rate,
          bpm: features.bpm,
          bpmConfidence: features.bpm_confidence,
          keyApproximate: features.key_approximate,
          mode: features.mode,
          meanRms: features.mean_rms,
          meanEnergy: features.mean_energy,
          energyTimeline,
          peakStart: features.peak?.start ?? null,
          peakEnd: features.peak?.end ?? null,
          peakScore: features.peak?.score ?? null,
          spectralCentroidMean: features.spectral_centroid_mean,
          spectralBandwidthMean: features.spectral_bandwidth_mean,
          zeroCrossingRateMean: features.zero_crossing_rate_mean,
          engagementKpis,
        },
        update: {
          durationSeconds: features.duration_seconds,
          sampleRate: features.sample_rate,
          bpm: features.bpm,
          bpmConfidence: features.bpm_confidence,
          keyApproximate: features.key_approximate,
          mode: features.mode,
          meanRms: features.mean_rms,
          meanEnergy: features.mean_energy,
          energyTimeline,
          peakStart: features.peak?.start ?? null,
          peakEnd: features.peak?.end ?? null,
          peakScore: features.peak?.score ?? null,
          spectralCentroidMean: features.spectral_centroid_mean,
          spectralBandwidthMean: features.spectral_bandwidth_mean,
          zeroCrossingRateMean: features.zero_crossing_rate_mean,
          engagementKpis,
        },
      });

      await this.updateAnalysis(analysisId, {
        status: AnalysisStatus.LANGUAGE_ANALYZING,
        progress: 82,
        currentStep: 'language_analyzing',
      });

      const nouchiHits = await this.nouchi.detectForAnalysis(analysisId);
      this.logger.log(
        `Nouchi detections for ${analysisId}: ${nouchiHits.length}`,
      );

      await this.updateAnalysis(analysisId, {
        status: AnalysisStatus.FLOW_ANALYZING,
        progress: 90,
        currentStep: 'flow_analyzing',
      });

      const flowFeature = await this.flow.analyzeForAnalysis(analysisId);
      this.logger.log(
        `Flow segments for ${analysisId}: ${flowFeature.segmentCount}`,
      );

      await this.updateAnalysis(analysisId, {
        status: AnalysisStatus.LYRICAL_ANALYZING,
        progress: 92,
        currentStep: 'structure_analyzing',
      });

      const structureFeature =
        await this.structure.analyzeForAnalysis(analysisId);
      this.logger.log(
        `Structure segments for ${analysisId}: ${structureFeature.segmentCount}`,
      );

      await this.updateAnalysis(analysisId, {
        status: AnalysisStatus.THEME_ANALYZING,
        progress: 95,
        currentStep: 'insight_generating',
      });

      const insight = await this.insight.generateForAnalysis(analysisId);
      this.logger.log(
        `Insight for ${analysisId}: provider=${insight.provider} model=${insight.model}`,
      );

      const engagement = await this.engagement.finalizeForAnalysis(analysisId);
      this.logger.log(
        `Engagement for ${analysisId}: energy=${engagement.energy} popularity=${engagement.popularity} source=${engagement.source}`,
      );

      await this.updateAnalysis(analysisId, {
        status: AnalysisStatus.FINALIZING,
        progress: 98,
        currentStep: 'finalizing',
      });

      await this.prisma.analysisJob.updateMany({
        where: {
          analysisId,
          step: { in: [ANALYSIS_JOB_ANALYZE, ANALYSIS_JOB_TRANSCRIBE] },
        },
        data: { status: 'completed', lastError: null },
      });

      await this.updateAnalysis(analysisId, {
        status: AnalysisStatus.COMPLETED,
        progress: 100,
        currentStep: 'completed',
        completedAt: new Date(),
      });

      this.logger.log(`Analysis ${analysisId} completed`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Analysis ${analysisId} failed: ${message}`);

      await this.prisma.analysisJob.updateMany({
        where: {
          analysisId,
          step: { in: [ANALYSIS_JOB_ANALYZE, ANALYSIS_JOB_TRANSCRIBE] },
        },
        data: { status: 'failed', lastError: message },
      });

      await this.updateAnalysis(analysisId, {
        status: AnalysisStatus.FAILED,
        currentStep: 'failed',
        errorCode: 'ANALYSIS_FAILED',
        errorMessage: message,
        completedAt: new Date(),
      });

      throw error;
    }
  }

  private async updateAnalysis(
    analysisId: string,
    data: {
      status?: AnalysisStatus;
      progress?: number;
      currentStep?: string | null;
      errorCode?: string | null;
      errorMessage?: string | null;
      startedAt?: Date | null;
      completedAt?: Date | null;
    },
  ): Promise<void> {
    await this.prisma.analysis.update({
      where: { id: analysisId },
      data,
    });
  }
}
