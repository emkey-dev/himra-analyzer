import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Artist } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ArtistsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<Artist[]> {
    return this.prisma.artist.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async getById(id: string): Promise<Artist> {
    const artist = await this.prisma.artist.findUnique({ where: { id } });
    if (!artist) {
      throw new NotFoundException('Artist not found');
    }
    return artist;
  }

  async findBySlug(slug: string): Promise<Artist | null> {
    return this.prisma.artist.findUnique({ where: { slug } });
  }

  async create(input: {
    name: string;
    slug?: string;
    country?: string;
    bio?: string;
  }): Promise<Artist> {
    const slug = input.slug ?? this.slugify(input.name);
    const existing = await this.findBySlug(slug);
    if (existing) {
      throw new ConflictException('Artist slug already exists');
    }

    return this.prisma.artist.create({
      data: {
        name: input.name.trim(),
        slug,
        ...(input.country !== undefined ? { country: input.country } : {}),
        ...(input.bio !== undefined ? { bio: input.bio } : {}),
      },
    });
  }

  async findOrCreateByName(name: string, country?: string): Promise<Artist> {
    const slug = this.slugify(name);
    const existing = await this.findBySlug(slug);
    if (existing) {
      return existing;
    }

    return this.prisma.artist.create({
      data: {
        name: name.trim(),
        slug,
        ...(country !== undefined ? { country } : {}),
      },
    });
  }

  slugify(value: string): string {
    return value
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);
  }
}
