import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { normalizeNouchiText } from '../nouchi/nouchi-matcher';
import { PrismaService } from '../prisma/prisma.service';
import type {
  CreateLexiconDto,
  UpdateLexiconDto,
} from './dto/lexicon.schemas';

@Injectable()
export class AdminLexiconService {
  constructor(private readonly prisma: PrismaService) {}

  list(query?: { q?: string; active?: boolean }) {
    const where: Prisma.NouchiLexiconWhereInput = {};
    if (typeof query?.active === 'boolean') {
      where.active = query.active;
    }
    if (query?.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { term: { contains: q, mode: 'insensitive' } },
        { normalized: { contains: normalizeNouchiText(q), mode: 'insensitive' } },
        { glossFr: { contains: q, mode: 'insensitive' } },
        { category: { contains: q, mode: 'insensitive' } },
      ];
    }

    return this.prisma.nouchiLexicon.findMany({
      where,
      orderBy: [{ active: 'desc' }, { normalized: 'asc' }],
    });
  }

  async create(dto: CreateLexiconDto) {
    const normalized = normalizeNouchiText(dto.term);
    const aliases = (dto.aliases ?? [])
      .map(normalizeNouchiText)
      .filter((alias) => alias && alias !== normalized);

    try {
      return await this.prisma.nouchiLexicon.create({
        data: {
          term: dto.term.trim(),
          normalized,
          aliases,
          glossFr: dto.glossFr ?? null,
          glossEn: dto.glossEn ?? null,
          category: dto.category ?? null,
          kind: dto.kind,
          notes: dto.notes ?? null,
          active: dto.active ?? true,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Lexicon term already exists');
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateLexiconDto) {
    const existing = await this.prisma.nouchiLexicon.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Lexicon entry not found');
    }

    const nextTerm = dto.term?.trim() ?? existing.term;
    const normalized = normalizeNouchiText(nextTerm);
    const aliases = (dto.aliases ?? existing.aliases)
      .map(normalizeNouchiText)
      .filter((alias) => alias && alias !== normalized);

    try {
      return await this.prisma.nouchiLexicon.update({
        where: { id },
        data: {
          term: nextTerm,
          normalized,
          aliases,
          glossFr: dto.glossFr === undefined ? existing.glossFr : dto.glossFr,
          glossEn: dto.glossEn === undefined ? existing.glossEn : dto.glossEn,
          category:
            dto.category === undefined ? existing.category : dto.category,
          kind: dto.kind ?? existing.kind,
          notes: dto.notes === undefined ? existing.notes : dto.notes,
          active: dto.active ?? existing.active,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Lexicon term already exists');
      }
      throw error;
    }
  }

  async deactivate(id: string) {
    const existing = await this.prisma.nouchiLexicon.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Lexicon entry not found');
    }
    return this.prisma.nouchiLexicon.update({
      where: { id },
      data: { active: false },
    });
  }
}
