import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  RETENTION_JOB_PURGE,
  RETENTION_QUEUE,
} from '../queue/retention.constants';
import { RetentionService } from './retention.service';

@Processor(RETENTION_QUEUE)
export class RetentionProcessor extends WorkerHost {
  private readonly logger = new Logger(RetentionProcessor.name);

  constructor(private readonly retention: RetentionService) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    if (job.name !== RETENTION_JOB_PURGE) {
      this.logger.warn(`Unknown retention job ${job.name}`);
      return { skipped: true };
    }

    if (!this.retention.isEnabled()) {
      this.logger.log('Retention disabled — skipping purge job');
      return { skipped: true, reason: 'disabled' };
    }

    return this.retention.purgeExpired();
  }
}
