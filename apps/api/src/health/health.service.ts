import { Injectable } from '@nestjs/common';
import { AiClientService } from '../ai/ai-client.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

export interface HealthReport {
  status: 'ok' | 'degraded';
  service: string;
  checks: {
    api: 'up';
    database: 'up' | 'down';
    redis: 'up' | 'down';
    ai: 'up' | 'down';
  };
  timestamp: string;
}

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly aiClient: AiClientService,
  ) {}

  async check(): Promise<HealthReport> {
    const [database, redis, ai] = await Promise.all([
      this.checkDatabase(),
      this.checkRedis(),
      this.checkAi(),
    ]);

    const status: HealthReport['status'] =
      database === 'up' && redis === 'up' ? 'ok' : 'degraded';

    return {
      status: ai === 'down' && status === 'ok' ? 'degraded' : status,
      service: 'himra-api',
      checks: {
        api: 'up',
        database,
        redis,
        ai,
      },
      timestamp: new Date().toISOString(),
    };
  }

  private async checkDatabase(): Promise<'up' | 'down'> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return 'up';
    } catch {
      return 'down';
    }
  }

  private async checkRedis(): Promise<'up' | 'down'> {
    try {
      const pong = await this.redis.ping();
      return pong === 'PONG' ? 'up' : 'down';
    } catch {
      return 'down';
    }
  }

  private async checkAi(): Promise<'up' | 'down'> {
    return (await this.aiClient.health()) ? 'up' : 'down';
  }
}
