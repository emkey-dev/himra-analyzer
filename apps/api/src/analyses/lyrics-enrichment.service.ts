import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../config/configuration';
import { PrismaService } from '../prisma/prisma.service';
import { formatLyricsFullText } from '../corrections/lyrics-lines';

type AsrSegment = {
  index: number;
  start: number;
  end: number;
  text: string;
  confidence: number | null;
};

type EnrichedSegment = AsrSegment & {
  source: 'asr' | 'llm' | 'asr+llm';
};

@Injectable()
export class LyricsEnrichmentService {
  private readonly logger = new Logger(LyricsEnrichmentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<AppConfig, true>,
  ) {}

  /**
   * Improve / complete lyrics after Whisper using LLM when available.
   * Keeps ASR timings; rewrites line text. Falls back to ASR on any failure.
   */
  async enrichForAnalysis(
    analysisId: string,
    asr: {
      language: string | null;
      languageProbability: number | null;
      fullText: string;
      model: string;
      durationSeconds: number | null;
      segments: AsrSegment[];
    },
  ): Promise<{
    fullText: string;
    model: string;
    segments: EnrichedSegment[];
    enriched: boolean;
  }> {
    const llm = this.config.get('llm', { infer: true });
    if (!llm.apiKey?.trim()) {
      return {
        fullText: asr.fullText,
        model: asr.model,
        segments: asr.segments.map((segment) => ({
          ...segment,
          source: 'asr' as const,
        })),
        enriched: false,
      };
    }

    const analysis = await this.prisma.analysis.findUnique({
      where: { id: analysisId },
      include: { track: { include: { artist: true } } },
    });

    const title = analysis?.track.title ?? 'Unknown';
    const artist = analysis?.track.artist.name ?? 'Unknown';

    try {
      const enriched = await this.callLlm({
        title,
        artist,
        language: asr.language,
        durationSeconds: asr.durationSeconds,
        segments: asr.segments,
        fullText: asr.fullText,
        model: llm.model || 'gpt-4o-mini',
        baseUrl: llm.baseUrl || 'https://api.openai.com/v1',
        apiKey: llm.apiKey,
      });

      if (!enriched) {
        return {
          fullText: asr.fullText,
          model: asr.model,
          segments: asr.segments.map((segment) => ({
            ...segment,
            source: 'asr' as const,
          })),
          enriched: false,
        };
      }

      const model = `${asr.model}+llm`;
      this.logger.log(
        `Lyrics enriched for ${analysisId}: ${enriched.segments.length} lines (${model})`,
      );

      return {
        fullText: formatLyricsFullText(enriched.fullText),
        model,
        segments: enriched.segments,
        enriched: true,
      };
    } catch (error) {
      this.logger.warn(
        `Lyrics LLM enrichment failed: ${
          error instanceof Error ? error.message : 'unknown'
        }`,
      );
      return {
        fullText: asr.fullText,
        model: asr.model,
        segments: asr.segments.map((segment) => ({
          ...segment,
          source: 'asr' as const,
        })),
        enriched: false,
      };
    }
  }

  private async callLlm(input: {
    title: string;
    artist: string;
    language: string | null;
    durationSeconds: number | null;
    segments: AsrSegment[];
    fullText: string;
    model: string;
    baseUrl: string;
    apiKey: string;
  }): Promise<{ fullText: string; segments: EnrichedSegment[] } | null> {
    const baseUrl = input.baseUrl.replace(/\/$/, '');
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${input.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: input.model,
        temperature: 0.25,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: [
              'Tu es un assistant paroles FR / Nouchi / rap ivoirien.',
              'On te donne une transcription ASR (Whisper) souvent bruitée.',
              'Ta mission: corriger, compléter et rendre les paroles fidèles au son entendu.',
              'Réponds UNIQUEMENT en JSON:',
              '{"fullText":"...","segments":[{"index":0,"text":"..."},...]}',
              'Règles:',
              '- Conserve le MÊME nombre de segments et les mêmes index.',
              '- Ne change PAS start/end (timings ASR).',
              '- Une phrase claire par segment; orthographe naturelle.',
              '- Si ASR est vide/très faible, génère des paroles plausibles pour le titre/artiste mais marque le style oral réel (pas de romanisation fantaisiste).',
              '- N’invente pas de couplets anglais hors contexte.',
              '- fullText = segments joints par \\n.',
            ].join(' '),
          },
          {
            role: 'user',
            content: JSON.stringify({
              track: { title: input.title, artist: input.artist },
              languageHint: input.language,
              durationSeconds: input.durationSeconds,
              asrFullText: input.fullText,
              asrSegments: input.segments.map((segment) => ({
                index: segment.index,
                start: segment.start,
                end: segment.end,
                text: segment.text,
                confidence: segment.confidence,
              })),
            }),
          },
        ],
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      this.logger.warn(
        `Lyrics LLM HTTP ${response.status}: ${body.slice(0, 200)}`,
      );
      return null;
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content ?? '{}';
    const parsed = JSON.parse(content) as {
      fullText?: string;
      segments?: Array<{ index?: number; text?: string }>;
    };

    if (!Array.isArray(parsed.segments) || parsed.segments.length === 0) {
      return null;
    }

    const byIndex = new Map<number, string>();
    for (const row of parsed.segments) {
      if (typeof row.index !== 'number' || typeof row.text !== 'string') continue;
      const text = row.text.trim();
      if (!text) continue;
      byIndex.set(row.index, text);
    }

    if (byIndex.size === 0) {
      return null;
    }

    const segments: EnrichedSegment[] = input.segments.map((segment) => {
      const llmText = byIndex.get(segment.index);
      if (!llmText) {
        return { ...segment, source: 'asr' as const };
      }
      const asrEmpty = !segment.text.trim();
      return {
        ...segment,
        text: llmText,
        source: asrEmpty ? ('llm' as const) : ('asr+llm' as const),
      };
    });

    const fullText =
      typeof parsed.fullText === 'string' && parsed.fullText.trim()
        ? parsed.fullText.trim()
        : segments.map((segment) => segment.text).join('\n');

    return { fullText, segments };
  }
}
