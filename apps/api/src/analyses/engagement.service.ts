import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import type { AppConfig } from '../config/configuration';
import { PrismaService } from '../prisma/prisma.service';
import {
  deriveEngagementKpis,
  mergeLlmCalibration,
  normalizeEngagementKpis,
  type EngagementKpis,
} from './engagement-kpis';

@Injectable()
export class EngagementService {
  private readonly logger = new Logger(EngagementService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<AppConfig, true>,
  ) {}

  /**
   * Recompute v2 KPIs (+ optional LLM popularity calibration) and persist.
   */
  async finalizeForAnalysis(analysisId: string): Promise<EngagementKpis> {
    const analysis = await this.prisma.analysis.findUnique({
      where: { id: analysisId },
      include: {
        track: { include: { artist: true } },
        audioFeature: true,
        flowFeature: true,
      },
    });

    if (!analysis?.audioFeature) {
      throw new Error('Audio features missing for engagement finalization');
    }

    const features = analysis.audioFeature;
    const timeline = Array.isArray(features.energyTimeline)
      ? (features.energyTimeline as Array<{ t?: number; energy?: number }>)
      : [];

    let kpis = deriveEngagementKpis({
      meanRms: features.meanRms,
      meanEnergy: features.meanEnergy,
      peakScore: features.peakScore,
      peakStart: features.peakStart,
      peakEnd: features.peakEnd,
      bpm: features.bpm,
      bpmConfidence: features.bpmConfidence,
      durationSeconds: features.durationSeconds,
      spectralCentroidMean: features.spectralCentroidMean,
      sampleRate: features.sampleRate,
      energyTimeline: timeline,
      meanWordsPerSecond: analysis.flowFeature?.meanWordsPerSecond ?? null,
      densityDominant: analysis.flowFeature?.densityDominant ?? null,
    });

    kpis = await this.maybeCalibrateWithLlm(kpis, {
      title: analysis.track.title,
      artist: analysis.track.artist.name,
      bpm: features.bpm,
      meanEnergy: features.meanEnergy,
      peakScore: features.peakScore,
      durationSeconds: features.durationSeconds,
      densityDominant: analysis.flowFeature?.densityDominant ?? null,
      meanWordsPerSecond: analysis.flowFeature?.meanWordsPerSecond ?? null,
      base: kpis,
    });

    await this.prisma.audioFeature.update({
      where: { analysisId },
      data: {
        engagementKpis: kpis as unknown as Prisma.InputJsonValue,
      },
    });

    return kpis;
  }

  resolveForFeatures(features: {
    meanRms: number | null;
    meanEnergy: number | null;
    peakScore: number | null;
    peakStart: number | null;
    peakEnd: number | null;
    bpm: number | null;
    bpmConfidence: number | null;
    durationSeconds: number | null;
    spectralCentroidMean: number | null;
    sampleRate: number | null;
    energyTimeline: unknown;
    engagementKpis: unknown;
    meanWordsPerSecond?: number | null;
    densityDominant?: string | null;
  }): EngagementKpis {
    const stored = normalizeEngagementKpis(features.engagementKpis);
    const timeline = Array.isArray(features.energyTimeline)
      ? (features.energyTimeline as Array<{ t?: number; energy?: number }>)
      : [];

    // Always refresh heuristic layer to v2; keep LLM popularity/rationale if present.
    const fresh = deriveEngagementKpis({
      meanRms: features.meanRms,
      meanEnergy: features.meanEnergy,
      peakScore: features.peakScore,
      peakStart: features.peakStart,
      peakEnd: features.peakEnd,
      bpm: features.bpm,
      bpmConfidence: features.bpmConfidence,
      durationSeconds: features.durationSeconds,
      spectralCentroidMean: features.spectralCentroidMean,
      sampleRate: features.sampleRate,
      energyTimeline: timeline,
      meanWordsPerSecond: features.meanWordsPerSecond ?? null,
      densityDominant: features.densityDominant ?? null,
      popularityHint:
        stored?.source === 'heuristic+llm' ? stored.popularity : null,
    });

    if (stored?.source === 'heuristic+llm') {
      return {
        ...fresh,
        popularity: stored.popularity,
        source: 'heuristic+llm',
        rationale: stored.rationale ?? null,
      };
    }

    return fresh;
  }

  private async maybeCalibrateWithLlm(
    base: EngagementKpis,
    context: {
      title: string;
      artist: string;
      bpm: number | null;
      meanEnergy: number | null;
      peakScore: number | null;
      durationSeconds: number | null;
      densityDominant: string | null;
      meanWordsPerSecond: number | null;
      base: EngagementKpis;
    },
  ): Promise<EngagementKpis> {
    const llm = this.config.get('llm', { infer: true });
    if (!llm.apiKey?.trim()) {
      return base;
    }

    try {
      const baseUrl = (llm.baseUrl || 'https://api.openai.com/v1').replace(
        /\/$/,
        '',
      );
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${llm.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: llm.model || 'gpt-4o-mini',
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: [
                'Tu estimes la popularité et l’impact d’écoute d’un morceau.',
                'Réponds UNIQUEMENT en JSON:',
                '{"popularity":0-1,"energy":0-1,"tonus":0-1,"appeal":0-1,"replayability":0-1,"rationale":"phrase courte FR"}',
                'popularity = notoriété / hit potential / diffusion probable (pas seulement le loudness).',
                'Si l’artiste ou le titre est très connu (scène locale ou internationale), monte popularity.',
                'Si le profil sonore est intense (rap/drill énergique), ne sous-note pas energy/tonus.',
                'Les scores MIR fournis sont une base: corrige-les si incohérents avec la notoriété.',
                'Reste prudent: ce sont des INTERPRÉTATIONS, pas des faits chart.',
              ].join(' '),
            },
            {
              role: 'user',
              content: JSON.stringify({
                track: { title: context.title, artist: context.artist },
                mir: {
                  bpm: context.bpm,
                  meanEnergy: context.meanEnergy,
                  peakScore: context.peakScore,
                  durationSeconds: context.durationSeconds,
                  densityDominant: context.densityDominant,
                  meanWordsPerSecond: context.meanWordsPerSecond,
                },
                heuristicKpis: context.base,
              }),
            },
          ],
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        this.logger.warn(
          `LLM engagement failed (${response.status}): ${body.slice(0, 200)}`,
        );
        return base;
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = payload.choices?.[0]?.message?.content ?? '{}';
      const parsed = JSON.parse(content) as Record<string, unknown>;
      const num = (key: string) => {
        const value = Number(parsed[key]);
        return Number.isFinite(value) ? value : undefined;
      };

      const calibrated = mergeLlmCalibration(base, {
        popularity: num('popularity'),
        energy: num('energy'),
        tonus: num('tonus'),
        appeal: num('appeal'),
        replayability: num('replayability'),
        rationale:
          typeof parsed.rationale === 'string' ? parsed.rationale : undefined,
      });

      this.logger.log(
        `Engagement LLM calibrated for « ${context.title} »: popularity=${calibrated.popularity}`,
      );
      return calibrated;
    } catch (error) {
      this.logger.warn(
        `LLM engagement error: ${
          error instanceof Error ? error.message : 'unknown'
        }`,
      );
      return base;
    }
  }
}
