import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../config/configuration';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { computeRetentionCutoff } from './retention-policy';

export interface RetentionRunResult {
  retentionDays: number;
  cutoff: string;
  scanned: number;
  purged: number;
  failed: number;
  errors: Array<{ id: string; message: string }>;
}

@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly config: ConfigService<AppConfig, true>,
  ) {}

  isEnabled(): boolean {
    return this.config.get('retention', { infer: true }).enabled;
  }

  retentionDays(): number {
    return this.config.get('retention', { infer: true }).days;
  }

  async status(): Promise<{
    enabled: boolean;
    retentionDays: number;
    cutoff: string;
    eligibleCount: number;
    deletedCount: number;
  }> {
    const days = this.retentionDays();
    const cutoff = computeRetentionCutoff(new Date(), days);
    const [eligibleCount, deletedCount] = await Promise.all([
      this.prisma.audioFile.count({
        where: { deletedAt: null, createdAt: { lt: cutoff } },
      }),
      this.prisma.audioFile.count({
        where: { deletedAt: { not: null } },
      }),
    ]);

    return {
      enabled: this.isEnabled(),
      retentionDays: days,
      cutoff: cutoff.toISOString(),
      eligibleCount,
      deletedCount,
    };
  }

  /**
   * Soft-delete expired AudioFile rows and remove S3 objects.
   * Analysis / transcript metadata is retained.
   */
  async purgeExpired(now = new Date()): Promise<RetentionRunResult> {
    const days = this.retentionDays();
    const cutoff = computeRetentionCutoff(now, days);
    const candidates = await this.prisma.audioFile.findMany({
      where: {
        deletedAt: null,
        createdAt: { lt: cutoff },
      },
      select: {
        id: true,
        objectKey: true,
      },
      take: 200,
      orderBy: { createdAt: 'asc' },
    });

    const result: RetentionRunResult = {
      retentionDays: days,
      cutoff: cutoff.toISOString(),
      scanned: candidates.length,
      purged: 0,
      failed: 0,
      errors: [],
    };

    for (const file of candidates) {
      try {
        await this.storage.deleteObject(file.objectKey);
        await this.prisma.audioFile.update({
          where: { id: file.id },
          data: { deletedAt: now },
        });
        result.purged += 1;
      } catch (err) {
        result.failed += 1;
        const message = err instanceof Error ? err.message : String(err);
        result.errors.push({ id: file.id, message });
        this.logger.warn(`Retention failed for ${file.id}: ${message}`);
      }
    }

    this.logger.log(
      `Retention purge: scanned=${result.scanned} purged=${result.purged} failed=${result.failed} cutoff=${result.cutoff}`,
    );
    return result;
  }
}
