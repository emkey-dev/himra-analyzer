import { Injectable } from '@nestjs/common';
import { ClaimKind } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  matchNouchiInSegments,
  normalizeNouchiText,
  type LexiconMatchKind,
} from './nouchi-matcher';

@Injectable()
export class NouchiService {
  constructor(private readonly prisma: PrismaService) {}

  async detectForAnalysis(analysisId: string) {
    const transcript = await this.prisma.transcript.findUnique({
      where: { analysisId },
      include: {
        segments: { orderBy: { index: 'asc' } },
      },
    });

    await this.prisma.languageSegment.deleteMany({ where: { analysisId } });

    if (!transcript || transcript.segments.length === 0) {
      return [];
    }

    const lexicon = await this.prisma.nouchiLexicon.findMany({
      where: { active: true },
      select: {
        id: true,
        term: true,
        normalized: true,
        aliases: true,
        kind: true,
      },
    });

    const matches = matchNouchiInSegments(
      transcript.segments.map((segment) => ({
        id: segment.id,
        start: segment.start,
        end: segment.end,
        text: segment.text,
      })),
      lexicon.map((entry) => ({
        id: entry.id,
        term: entry.term,
        normalized: entry.normalized || normalizeNouchiText(entry.term),
        aliases: entry.aliases,
        kind: entry.kind as LexiconMatchKind,
      })),
    );

    if (matches.length === 0) {
      return [];
    }

    await this.prisma.languageSegment.createMany({
      data: matches.map((match) => ({
        analysisId,
        transcriptSegmentId: match.transcriptSegmentId,
        lexiconId: match.lexiconId,
        start: match.start,
        end: match.end,
        surfaceForm: match.surfaceForm,
        normalizedForm: match.normalizedForm,
        kind: match.kind,
        claimKind:
          match.kind === 'DETECTED' ? ClaimKind.FACT : ClaimKind.UNCERTAIN,
        confidence: match.confidence,
        contextSnippet: match.contextSnippet,
      })),
    });

    return this.listForAnalysis(analysisId);
  }

  async listForAnalysis(analysisId: string) {
    return this.prisma.languageSegment.findMany({
      where: { analysisId },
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
      orderBy: [{ start: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async summaryForAnalysis(analysisId: string) {
    const detections = await this.listForAnalysis(analysisId);
    const byKind = {
      DETECTED: 0,
      POTENTIAL: 0,
      UNKNOWN: 0,
    };
    for (const hit of detections) {
      byKind[hit.kind] += 1;
    }

    const uniqueTerms = new Set(
      detections.map((hit) => hit.normalizedForm),
    ).size;

    return {
      analysisId,
      total: detections.length,
      uniqueTerms,
      byKind,
      detections,
    };
  }
}
