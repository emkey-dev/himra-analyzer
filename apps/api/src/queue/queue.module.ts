import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import type { AppConfig } from '../config/configuration';
import { ANALYSIS_QUEUE } from './analysis.constants';

function redisConnectionFromUrl(redisUrl: string): {
  host: string;
  port: number;
  password?: string;
} {
  const url = new URL(redisUrl);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
  };
}

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) => ({
        connection: redisConnectionFromUrl(
          config.get('redisUrl', { infer: true }),
        ),
      }),
    }),
    BullModule.registerQueue({
      name: ANALYSIS_QUEUE,
    }),
  ],
  exports: [BullModule],
})
export class QueueModule {}
