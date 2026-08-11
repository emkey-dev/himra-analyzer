import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClaimKind, Prisma } from '@prisma/client';
import type { AppConfig } from '../config/configuration';
import { PrismaService } from '../prisma/prisma.service';
import { RetrievalService } from '../rag/retrieval.service';
import {
  buildInsightSystemPrompt,
  buildTemplateInsight,
  parseLlmInsightJson,
  type GeneratedInsight,
  type InsightEvidenceBundle,
} from './insight-generator';

@Injectable()
export class InsightService {
  private readonly logger = new Logger(InsightService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<AppConfig, true>,
    private readonly retrieval: RetrievalService,
  ) {}

  async generateForAnalysis(analysisId: string) {
    const evidence = await this.collectEvidence(analysisId);
    const template = buildTemplateInsight(evidence);
    const generated = await this.maybeEnrichWithLlm(template, evidence);

    await this.prisma.aIInsight.deleteMany({ where: { analysisId } });

    return this.prisma.aIInsight.create({
      data: {
        analysisId,
        summary: generated.summary,
        claims: generated.claims as unknown as Prisma.InputJsonValue,
        retrievalSources:
          generated.retrievalSources as unknown as Prisma.InputJsonValue,
        model: generated.model,
        provider: generated.provider,
        grounded: true,
        claimKind: ClaimKind.INTERPRETATION,
        promptVersion: generated.promptVersion,
      },
    });
  }

  async getForAnalysis(analysisId: string) {
    return this.prisma.aIInsight.findUnique({ where: { analysisId } });
  }

  toPayload(insight: {
    id: string;
    analysisId: string;
    summary: string;
    claims: Prisma.JsonValue;
    retrievalSources: Prisma.JsonValue | null;
    model: string;
    provider: string;
    grounded: boolean;
    claimKind: ClaimKind;
    promptVersion: string;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: insight.id,
      analysisId: insight.analysisId,
      summary: insight.summary,
      claims: Array.isArray(insight.claims) ? insight.claims : [],
      retrievalSources: Array.isArray(insight.retrievalSources)
        ? insight.retrievalSources
        : [],
      model: insight.model,
      provider: insight.provider,
      grounded: insight.grounded,
      claimKind: insight.claimKind,
      promptVersion: insight.promptVersion,
      createdAt: insight.createdAt,
      updatedAt: insight.updatedAt,
    };
  }

  private async collectEvidence(
    analysisId: string,
  ): Promise<InsightEvidenceBundle> {
    const analysis = await this.prisma.analysis.findUnique({
      where: { id: analysisId },
      include: {
        track: { include: { artist: true } },
        transcript: {
          include: { segments: { orderBy: { index: 'asc' }, take: 8 } },
        },
        audioFeature: true,
        flowFeature: true,
        languageSegments: {
          include: {
            lexicon: { select: { term: true } },
          },
          orderBy: { start: 'asc' },
          take: 40,
        },
      },
    });

    if (!analysis) {
      throw new Error('Analysis not found for insight generation');
    }

    const termCounts = new Map<string, number>();
    for (const hit of analysis.languageSegments) {
      const term = hit.lexicon?.term ?? hit.normalizedForm;
      termCounts.set(term, (termCounts.get(term) ?? 0) + 1);
    }
    const nouchiTopTerms = [...termCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([term]) => term);

    const preview = analysis.transcript?.fullText?.trim()
      ? analysis.transcript.fullText.trim().slice(0, 280)
      : analysis.transcript?.segments.map((s) => s.text).join(' ').slice(0, 280) ||
        null;

    const retrieval = await this.retrieval.retrieveForAnalysis(analysisId);

    return {
      trackTitle: analysis.track.title,
      artistName: analysis.track.artist.name,
      transcriptLanguage: analysis.transcript?.language ?? null,
      transcriptPreview: preview,
      hasSpeech: (analysis.transcript?.segments.length ?? 0) > 0,
      bpm: analysis.audioFeature?.bpm ?? null,
      keyApproximate: analysis.audioFeature?.keyApproximate ?? null,
      mode: analysis.audioFeature?.mode ?? null,
      meanEnergy: analysis.audioFeature?.meanEnergy ?? null,
      peakStart: analysis.audioFeature?.peakStart ?? null,
      peakEnd: analysis.audioFeature?.peakEnd ?? null,
      nouchiTotal: analysis.languageSegments.length,
      nouchiTopTerms,
      flowSegmentCount: analysis.flowFeature?.segmentCount ?? 0,
      meanWordsPerSecond: analysis.flowFeature?.meanWordsPerSecond ?? null,
      peakWordsPerSecond: analysis.flowFeature?.peakWordsPerSecond ?? null,
      densityDominant: analysis.flowFeature?.densityDominant ?? null,
      retrieval,
    };
  }

  private async maybeEnrichWithLlm(
    fallback: GeneratedInsight,
    evidence: InsightEvidenceBundle,
  ): Promise<GeneratedInsight> {
    const llm = this.config.get('llm', { infer: true });
    if (!llm.apiKey?.trim()) {
      return fallback;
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
            { role: 'system', content: buildInsightSystemPrompt() },
            {
              role: 'user',
              content: JSON.stringify({
                evidence: {
                  ...evidence,
                  retrieval: evidence.retrieval,
                },
              }),
            },
          ],
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        this.logger.warn(
          `LLM insight failed (${response.status}): ${body.slice(0, 200)}`,
        );
        return fallback;
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = payload.choices?.[0]?.message?.content ?? '';
      return parseLlmInsightJson(content, fallback, llm.model || 'gpt-4o-mini');
    } catch (error) {
      this.logger.warn(
        `LLM insight error: ${error instanceof Error ? error.message : 'unknown'}`,
      );
      return fallback;
    }
  }
}
