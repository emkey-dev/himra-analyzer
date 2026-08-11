import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  retrieveTopChunks,
  tokenizeQuery,
  type RetrievalChunk,
  type RetrievableDocument,
} from './retrieval';

@Injectable()
export class RetrievalService {
  constructor(private readonly prisma: PrismaService) {}

  async retrieveForAnalysis(
    analysisId: string,
    queryOverride?: string,
  ): Promise<RetrievalChunk[]> {
    const analysis = await this.prisma.analysis.findUnique({
      where: { id: analysisId },
      include: {
        track: true,
        transcript: true,
        languageSegments: {
          include: { lexicon: true },
          take: 30,
          orderBy: { start: 'asc' },
        },
      },
    });
    if (!analysis) {
      return [];
    }

    const queryParts = [
      queryOverride?.trim() ?? '',
      analysis.transcript?.fullText ?? '',
      ...analysis.languageSegments.map(
        (hit) =>
          `${hit.surfaceForm} ${hit.normalizedForm} ${hit.lexicon?.term ?? ''} ${hit.lexicon?.glossFr ?? ''}`,
      ),
      analysis.track.title,
    ];
    const queryText = (
      queryOverride?.trim()
        ? [queryOverride.trim(), analysis.track.title].join(' ')
        : queryParts.join(' ')
    ).trim();
    if (!queryText) {
      return [];
    }

    const lexicon = await this.prisma.nouchiLexicon.findMany({
      where: { active: true },
    });

    const priorInsights = await this.prisma.aIInsight.findMany({
      where: {
        analysisId: { not: analysisId },
        analysis: { track: { artistId: analysis.track.artistId } },
      },
      include: {
        analysis: {
          include: { track: { select: { title: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 12,
    });

    const documents: RetrievableDocument[] = [
      ...lexicon.map((entry) => {
        const blob = [
          entry.term,
          entry.normalized,
          ...entry.aliases,
          entry.glossFr ?? '',
          entry.glossEn ?? '',
          entry.category ?? '',
        ].join(' ');
        return {
          id: entry.id,
          source: 'nouchi_lexicon' as const,
          title: entry.term,
          text: [entry.glossFr, entry.glossEn, entry.category]
            .filter(Boolean)
            .join(' · '),
          tokens: tokenizeQuery(blob),
        };
      }),
      ...analysis.languageSegments.map((hit) => ({
        id: hit.id,
        source: 'transcript_hit' as const,
        title: hit.surfaceForm,
        text: hit.contextSnippet ?? hit.normalizedForm,
        tokens: tokenizeQuery(
          `${hit.surfaceForm} ${hit.normalizedForm} ${hit.contextSnippet ?? ''}`,
        ),
      })),
      ...priorInsights.map((insight) => ({
        id: insight.id,
        source: 'prior_insight' as const,
        title: insight.analysis.track.title,
        text: insight.summary.slice(0, 220),
        tokens: tokenizeQuery(insight.summary),
      })),
    ];

    return retrieveTopChunks(queryText, documents, 8);
  }
}
