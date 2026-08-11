import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AnalysisStatus, ChatRole, Prisma } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../config/configuration';
import { PrismaService } from '../prisma/prisma.service';
import { RetrievalService } from '../rag/retrieval.service';
import {
  buildChatSystemPrompt,
  buildTemplateChatAnswer,
  MAX_CHAT_MESSAGES_PER_ANALYSIS,
  MAX_CHAT_QUESTION_CHARS,
  parseLlmChatJson,
  type ChatAnswer,
  type ChatEvidence,
} from './chat-answerer';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly retrieval: RetrievalService,
    private readonly config: ConfigService<AppConfig, true>,
  ) {}

  async listForUser(userId: string, analysisId: string) {
    await this.assertOwnedCompleted(userId, analysisId);
    const messages = await this.prisma.analysisChatMessage.findMany({
      where: { analysisId, userId },
      orderBy: { createdAt: 'asc' },
    });
    return messages.map((m) => this.toPayload(m));
  }

  async clearForUser(userId: string, analysisId: string) {
    await this.assertOwnedCompleted(userId, analysisId);
    const result = await this.prisma.analysisChatMessage.deleteMany({
      where: { analysisId, userId },
    });
    return { deleted: result.count };
  }

  async ask(userId: string, analysisId: string, message: string) {
    await this.assertOwnedCompleted(userId, analysisId);

    const trimmed = message.trim();
    if (!trimmed || trimmed.length > MAX_CHAT_QUESTION_CHARS) {
      throw new BadRequestException(
        `Message must be 1–${MAX_CHAT_QUESTION_CHARS} characters`,
      );
    }

    const count = await this.prisma.analysisChatMessage.count({
      where: { analysisId, userId },
    });
    if (count >= MAX_CHAT_MESSAGES_PER_ANALYSIS) {
      throw new BadRequestException(
        `Chat limit reached (${MAX_CHAT_MESSAGES_PER_ANALYSIS} messages). Clear the thread to continue.`,
      );
    }

    const userMessage = await this.prisma.analysisChatMessage.create({
      data: {
        analysisId,
        userId,
        role: ChatRole.USER,
        content: trimmed,
      },
    });

    const evidence = await this.collectEvidence(analysisId, trimmed);
    const template = buildTemplateChatAnswer(trimmed, evidence);
    const answer = await this.maybeEnrichWithLlm(template, evidence, trimmed);

    const assistantMessage = await this.prisma.analysisChatMessage.create({
      data: {
        analysisId,
        userId,
        role: ChatRole.ASSISTANT,
        content: answer.content,
        claimKind: answer.claimKind,
        retrievalSources:
          answer.retrievalSources as unknown as Prisma.InputJsonValue,
        model: answer.model,
        provider: answer.provider,
        promptVersion: answer.promptVersion,
      },
    });

    return {
      userMessage: this.toPayload(userMessage),
      assistantMessage: this.toPayload(assistantMessage),
    };
  }

  toPayload(message: {
    id: string;
    analysisId: string;
    userId: string;
    role: ChatRole;
    content: string;
    claimKind: string | null;
    retrievalSources: Prisma.JsonValue | null;
    model: string | null;
    provider: string | null;
    promptVersion: string | null;
    createdAt: Date;
  }) {
    return {
      id: message.id,
      analysisId: message.analysisId,
      userId: message.userId,
      role: message.role,
      content: message.content,
      claimKind: message.claimKind,
      retrievalSources: Array.isArray(message.retrievalSources)
        ? message.retrievalSources
        : [],
      model: message.model,
      provider: message.provider,
      promptVersion: message.promptVersion,
      createdAt: message.createdAt,
    };
  }

  private async assertOwnedCompleted(userId: string, analysisId: string) {
    const analysis = await this.prisma.analysis.findFirst({
      where: {
        id: analysisId,
        OR: [
          { requestedById: userId },
          { status: AnalysisStatus.COMPLETED },
        ],
      },
      select: { id: true, status: true },
    });
    if (!analysis) {
      throw new NotFoundException('Analyse introuvable');
    }
    if (analysis.status !== AnalysisStatus.COMPLETED) {
      throw new BadRequestException(
        'Le chat est disponible une fois l’analyse terminée',
      );
    }
  }

  private async collectEvidence(
    analysisId: string,
    question: string,
  ): Promise<ChatEvidence> {
    const analysis = await this.prisma.analysis.findUnique({
      where: { id: analysisId },
      include: {
        track: { include: { artist: true } },
        transcript: {
          include: { segments: { orderBy: { index: 'asc' }, take: 8 } },
        },
        audioFeature: true,
        flowFeature: true,
        insight: true,
        languageSegments: {
          include: { lexicon: { select: { term: true } } },
          orderBy: { start: 'asc' },
          take: 40,
        },
      },
    });

    if (!analysis) {
      throw new NotFoundException('Analysis not found');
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

    const retrieval = await this.retrieval.retrieveForAnalysis(
      analysisId,
      question,
    );

    return {
      trackTitle: analysis.track.title,
      artistName: analysis.track.artist.name,
      status: analysis.status,
      transcriptLanguage: analysis.transcript?.language ?? null,
      transcriptPreview: preview,
      hasSpeech: (analysis.transcript?.segments.length ?? 0) > 0,
      bpm: analysis.audioFeature?.bpm ?? null,
      bpmConfidence: analysis.audioFeature?.bpmConfidence ?? null,
      keyApproximate: analysis.audioFeature?.keyApproximate ?? null,
      mode: analysis.audioFeature?.mode ?? null,
      meanEnergy: analysis.audioFeature?.meanEnergy ?? null,
      peakStart: analysis.audioFeature?.peakStart ?? null,
      peakEnd: analysis.audioFeature?.peakEnd ?? null,
      peakScore: analysis.audioFeature?.peakScore ?? null,
      nouchiTotal: analysis.languageSegments.length,
      nouchiTopTerms,
      flowSegmentCount: analysis.flowFeature?.segmentCount ?? 0,
      meanWordsPerSecond: analysis.flowFeature?.meanWordsPerSecond ?? null,
      peakWordsPerSecond: analysis.flowFeature?.peakWordsPerSecond ?? null,
      densityDominant: analysis.flowFeature?.densityDominant ?? null,
      insightSummary: analysis.insight?.summary ?? null,
      retrieval,
    };
  }

  private async maybeEnrichWithLlm(
    fallback: ChatAnswer,
    evidence: ChatEvidence,
    question: string,
  ): Promise<ChatAnswer> {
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
            { role: 'system', content: buildChatSystemPrompt() },
            {
              role: 'user',
              content: JSON.stringify({ question, evidence }),
            },
          ],
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        this.logger.warn(
          `LLM chat failed (${response.status}): ${body.slice(0, 200)}`,
        );
        return fallback;
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = payload.choices?.[0]?.message?.content ?? '';
      return parseLlmChatJson(content, fallback, llm.model || 'gpt-4o-mini');
    } catch (error) {
      this.logger.warn(
        `LLM chat error: ${error instanceof Error ? error.message : 'unknown'}`,
      );
      return fallback;
    }
  }
}
