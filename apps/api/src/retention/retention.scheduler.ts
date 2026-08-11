import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  RETENTION_CRON,
  RETENTION_JOB_PURGE,
  RETENTION_QUEUE,
} from '../queue/retention.constants';
import { RetentionService } from './retention.service';

@Injectable()
export class RetentionScheduler implements OnModuleInit {
  private readonly logger = new Logger(RetentionScheduler.name);

  constructor(
    @InjectQueue(RETENTION_QUEUE) private readonly queue: Queue,
    private readonly retention: RetentionService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.retention.isEnabled()) {
      this.logger.log('Retention scheduler not registered (disabled)');
      return;
    }

    await this.queue.add(
      RETENTION_JOB_PURGE,
      {},
      {
        jobId: 'audio-retention-daily',
        repeat: { pattern: RETENTION_CRON },
        removeOnComplete: 20,
        removeOnFail: 50,
      },
    );

    this.logger.log(
      `Retention scheduler registered (${RETENTION_CRON}, ${this.retention.retentionDays()}d)`,
    );
  }
}
