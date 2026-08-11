import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  AnalysisStatus,
  CorrectionStatus,
  NouchiDetectionKind,
  Prisma,
} from '@prisma/client';
import { FlowService } from '../flow/flow.service';
import { normalizeNouchiText } from '../nouchi/nouchi-matcher';
import { NouchiService } from '../nouchi/nouchi.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  ReviewCorrectionDto,
  SubmitCorrectionDto,
} from './dto/corrections.schemas';
import { extractNonFrenchTokens, isLikelyFrenchWord } from './french-common-words';
import {
  formatLyricsFullText,
  buildSegmentPlan,
  isCollapsedSegments,
  splitLyricsIntoPhrases,
  alignPhrasesToTimeline,
} from './lyrics-lines';
import {
  applyReplacementsGlobally,
  detectWordReplacements,
  type TextReplacement,
} from './text-replacements';

@Injectable()
export class CorrectionsService {
  private readonly logger = new Logger(CorrectionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly flow: FlowService,
    private readonly nouchi: NouchiService,
  ) {}

  async submit(
    userId: string,
    analysisId: string,
    dto: SubmitCorrectionDto,
  ) {
    const analysis = await this.prisma.analysis.findFirst({
      where: {
        id: analysisId,
        OR: [
          { requestedById: userId },
          { status: AnalysisStatus.COMPLETED },
        ],
      },
      include: { transcript: true },
    });
    if (!analysis) {
      throw new NotFoundException('Analyse introuvable');
    }
    if (analysis.status !== AnalysisStatus.COMPLETED) {
      throw new BadRequestException(
        'Vous ne pouvez corriger que les analyses terminées',
      );
    }
    if (!analysis.transcript) {
      throw new BadRequestException('Transcription absente');
    }

    const original = analysis.transcript.fullText;
    const explicit = dto.replacements ?? [];
    let proposed = dto.proposedFullText.trim();
    if (explicit.length > 0) {
      // Garantit le remplacement global même si une occurrence a été oubliée
      proposed = applyReplacementsGlobally(proposed, explicit).trim();
    }

    if (proposed === original.trim()) {
      throw new BadRequestException('Aucune modification détectée');
    }

    const detected = detectWordReplacements(original, proposed);
    const merged = mergeReplacements(explicit, detected);

    const pending = await this.prisma.transcriptCorrection.findFirst({
      where: {
        analysisId,
        submittedById: userId,
        status: CorrectionStatus.PENDING,
      },
    });
    if (pending) {
      throw new ConflictException(
        'Une correction est déjà en attente pour cette chanson',
      );
    }

    return this.prisma.transcriptCorrection.create({
      data: {
        analysisId,
        trackId: analysis.trackId,
        submittedById: userId,
        originalFullText: original,
        proposedFullText: proposed,
        status: CorrectionStatus.PENDING,
        reviewNote:
          merged.length > 0
            ? `Remplacements: ${merged
                .map((item) =>
                  item.glossFr
                    ? `${item.from}→${item.to} (${item.glossFr})`
                    : `${item.from}→${item.to}`,
                )
                .join('; ')}`
            : null,
      },
      include: {
        submittedBy: {
          select: { id: true, email: true, displayName: true },
        },
        track: { select: { id: true, title: true } },
      },
    });
  }

  async listForAnalysis(userId: string, analysisId: string) {
    const analysis = await this.prisma.analysis.findFirst({
      where: {
        id: analysisId,
        OR: [
          { requestedById: userId },
          { status: AnalysisStatus.COMPLETED },
        ],
      },
      select: { id: true },
    });
    if (!analysis) {
      throw new NotFoundException('Analyse introuvable');
    }

    return this.prisma.transcriptCorrection.findMany({
      where: { analysisId, submittedById: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        reviewedBy: {
          select: { id: true, email: true, displayName: true },
        },
      },
    });
  }

  async listAdmin(params?: { status?: CorrectionStatus }) {
    return this.prisma.transcriptCorrection.findMany({
      where: params?.status ? { status: params.status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        submittedBy: {
          select: { id: true, email: true, displayName: true },
        },
        reviewedBy: {
          select: { id: true, email: true, displayName: true },
        },
        track: {
          select: { id: true, title: true },
        },
        analysis: {
          select: { id: true, status: true },
        },
      },
    });
  }

  async getAdmin(id: string) {
    const correction = await this.prisma.transcriptCorrection.findUnique({
      where: { id },
      include: {
        submittedBy: {
          select: { id: true, email: true, displayName: true },
        },
        reviewedBy: {
          select: { id: true, email: true, displayName: true },
        },
        track: {
          select: { id: true, title: true },
        },
        analysis: {
          select: { id: true, status: true },
        },
      },
    });
    if (!correction) {
      throw new NotFoundException('Correction introuvable');
    }
    return {
      ...correction,
      replacements: detectWordReplacements(
        correction.originalFullText,
        correction.proposedFullText,
      ),
      diff: buildLineDiff(
        correction.originalFullText,
        correction.proposedFullText,
      ),
    };
  }

  async review(adminId: string, id: string, dto: ReviewCorrectionDto) {
    const correction = await this.prisma.transcriptCorrection.findUnique({
      where: { id },
    });
    if (!correction) {
      throw new NotFoundException('Correction introuvable');
    }
    if (correction.status !== CorrectionStatus.PENDING) {
      throw new ConflictException('Cette correction a déjà été traitée');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.transcriptCorrection.update({
        where: { id },
        data: {
          status: dto.status,
          reviewNote: dto.reviewNote?.trim() || correction.reviewNote,
          reviewedById: adminId,
          reviewedAt: new Date(),
        },
        include: {
          submittedBy: {
            select: { id: true, email: true, displayName: true },
          },
          reviewedBy: {
            select: { id: true, email: true, displayName: true },
          },
          track: { select: { id: true, title: true } },
        },
      });

      if (dto.status === 'APPROVED') {
        await this.applyApprovedCorrection(tx, correction);
      }

      return row;
    });

    if (dto.status === 'APPROVED') {
      await this.regenerateDerivedFeatures(correction.analysisId);
      await this.upsertNouchiFromCorrection(correction);
    }

    return {
      ...updated,
      replacements: detectWordReplacements(
        updated.originalFullText,
        updated.proposedFullText,
      ),
      diff: buildLineDiff(
        updated.originalFullText,
        updated.proposedFullText,
      ),
    };
  }

  /**
   * Conserve les bornes temporelles ASR quand c’est possible.
   * Si un mega-bloc a été créé, reconstruit une phrase par créneau.
   */
  private async applyApprovedCorrection(
    tx: Prisma.TransactionClient,
    correction: {
      analysisId: string;
      originalFullText: string;
      proposedFullText: string;
      reviewNote: string | null;
    },
  ) {
    const transcript = await tx.transcript.findUnique({
      where: { analysisId: correction.analysisId },
      include: { segments: { orderBy: { index: 'asc' } } },
    });
    if (!transcript) {
      return;
    }

    const glossMap = parseGlossesFromNote(correction.reviewNote);
    const replacements = mergeReplacements(
      glossMap,
      detectWordReplacements(
        correction.originalFullText,
        correction.proposedFullText,
      ),
    );

    const replacedSegmentTexts =
      replacements.length > 0
        ? transcript.segments.map((segment) =>
            applyReplacementsGlobally(segment.text, replacements),
          )
        : undefined;

    const plan = buildSegmentPlan({
      segments: transcript.segments,
      proposedFullText: correction.proposedFullText,
      replacedSegmentTexts,
      durationSeconds: transcript.durationSeconds,
    });

    await tx.transcript.update({
      where: { id: transcript.id },
      data: { fullText: plan.fullText },
    });

    if (plan.mode === 'rebuild') {
      await tx.transcriptSegment.deleteMany({
        where: { transcriptId: transcript.id },
      });
      if (plan.rebuilt.length > 0) {
        await tx.transcriptSegment.createMany({
          data: plan.rebuilt.map((phrase) => ({
            transcriptId: transcript.id,
            index: phrase.index,
            start: phrase.start,
            end: phrase.end,
            text: phrase.text,
            confidence: null,
          })),
        });
      }
      return;
    }

    for (const update of plan.updates) {
      await tx.transcriptSegment.update({
        where: { id: update.id },
        data: { text: update.text },
      });
    }
  }

  /** Répare un transcript déjà collapsé (mega-bloc). */
  async repairCollapsedTranscript(analysisId: string): Promise<boolean> {
    const transcript = await this.prisma.transcript.findUnique({
      where: { analysisId },
      include: { segments: { orderBy: { index: 'asc' } } },
    });
    if (!transcript) {
      return false;
    }

    const phrases = splitLyricsIntoPhrases(
      formatLyricsFullText(transcript.fullText),
    );
    if (!isCollapsedSegments(transcript.segments, phrases.length)) {
      return false;
    }

    const rebuilt = alignPhrasesToTimeline(
      phrases,
      transcript.segments,
      transcript.durationSeconds,
    );

    await this.prisma.$transaction(async (tx) => {
      await tx.transcript.update({
        where: { id: transcript.id },
        data: { fullText: phrases.join('\n') },
      });
      await tx.transcriptSegment.deleteMany({
        where: { transcriptId: transcript.id },
      });
      if (rebuilt.length > 0) {
        await tx.transcriptSegment.createMany({
          data: rebuilt.map((phrase) => ({
            transcriptId: transcript.id,
            index: phrase.index,
            start: phrase.start,
            end: phrase.end,
            text: phrase.text,
            confidence: null,
          })),
        });
      }
    });

    await this.regenerateDerivedFeatures(analysisId);
    return true;
  }

  private async regenerateDerivedFeatures(analysisId: string) {
    try {
      await this.flow.analyzeForAnalysis(analysisId);
    } catch (error) {
      this.logger.warn(
        `Flow regen failed for ${analysisId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
    try {
      await this.nouchi.detectForAnalysis(analysisId);
    } catch (error) {
      this.logger.warn(
        `Nouchi regen failed for ${analysisId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private async upsertNouchiFromCorrection(correction: {
    proposedFullText: string;
    originalFullText: string;
    reviewNote: string | null;
  }) {
    const glosses = parseGlossesFromNote(correction.reviewNote);
    const replacements = mergeReplacements(
      glosses,
      detectWordReplacements(
        correction.originalFullText,
        correction.proposedFullText,
      ),
    );

    const candidates = new Map<string, { term: string; glossFr: string | null }>();

    for (const item of replacements) {
      if (isLikelySkipToken(item.to)) continue;
      if (isLikelyFrenchWord(item.to)) continue;
      candidates.set(normalizeNouchiText(item.to), {
        term: item.to,
        glossFr: item.glossFr ?? null,
      });
    }

    for (const token of extractNonFrenchTokens(correction.proposedFullText)) {
      const key = normalizeNouchiText(token);
      if (!candidates.has(key)) {
        candidates.set(key, { term: token, glossFr: null });
      }
    }

    for (const [normalized, payload] of candidates) {
      if (!normalized || normalized.length < 2) continue;
      try {
        await this.prisma.nouchiLexicon.upsert({
          where: { normalized },
          create: {
            term: payload.term,
            normalized,
            aliases: [],
            glossFr: payload.glossFr,
            kind: NouchiDetectionKind.POTENTIAL,
            notes: 'Ajouté automatiquement depuis une correction de paroles',
            active: true,
            category: 'auto-correction',
          },
          update: {
            glossFr: payload.glossFr ?? undefined,
            active: true,
            notes: 'Confirmé / mis à jour via correction de paroles',
          },
        });
      } catch (error) {
        this.logger.warn(
          `Nouchi upsert failed for ${normalized}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }
  }
}

function isLikelySkipToken(token: string): boolean {
  return token.trim().length < 2 || /^\d+$/.test(token.trim());
}

function mergeReplacements(
  primary: TextReplacement[],
  secondary: TextReplacement[],
): TextReplacement[] {
  const map = new Map<string, TextReplacement>();
  for (const item of [...secondary, ...primary]) {
    const key = item.from.toLowerCase();
    const existing = map.get(key);
    map.set(key, {
      from: item.from,
      to: item.to,
      glossFr: item.glossFr ?? existing?.glossFr ?? null,
    });
  }
  return [...map.values()];
}

function parseGlossesFromNote(note: string | null): TextReplacement[] {
  if (!note?.startsWith('Remplacements:')) {
    return [];
  }
  const body = note.replace(/^Remplacements:\s*/, '');
  const items: TextReplacement[] = [];
  for (const part of body.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const glossMatch = trimmed.match(/^(.+?)→(.+?)(?:\s*\((.+)\))?$/);
    if (!glossMatch) continue;
    items.push({
      from: glossMatch[1]!.trim(),
      to: glossMatch[2]!.trim(),
      glossFr: glossMatch[3]?.trim() ?? null,
    });
  }
  return items;
}

export type DiffLine = {
  type: 'same' | 'removed' | 'added';
  text: string;
};

export function buildLineDiff(original: string, proposed: string): DiffLine[] {
  const a = original.replace(/\r\n/g, '\n').split('\n');
  const b = proposed.replace(/\r\n/g, '\n').split('\n');
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array.from({ length: n + 1 }, () => 0),
  );

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i]![j] = (dp[i + 1]![j + 1] ?? 0) + 1;
      } else {
        dp[i]![j] = Math.max(dp[i + 1]![j] ?? 0, dp[i]![j + 1] ?? 0);
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      lines.push({ type: 'same', text: a[i]! });
      i += 1;
      j += 1;
    } else if ((dp[i + 1]![j] ?? 0) >= (dp[i]![j + 1] ?? 0)) {
      lines.push({ type: 'removed', text: a[i]! });
      i += 1;
    } else {
      lines.push({ type: 'added', text: b[j]! });
      j += 1;
    }
  }
  while (i < m) {
    lines.push({ type: 'removed', text: a[i]! });
    i += 1;
  }
  while (j < n) {
    lines.push({ type: 'added', text: b[j]! });
    j += 1;
  }
  return lines;
}
