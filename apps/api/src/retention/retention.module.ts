import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { RETENTION_QUEUE } from '../queue/retention.constants';
import { StorageModule } from '../storage/storage.module';
import { PrismaModule } from '../prisma/prisma.module';
import { RetentionService } from './retention.service';
import { RetentionProcessor } from './retention.processor';
import { RetentionScheduler } from './retention.scheduler';

@Module({
  imports: [
    PrismaModule,
    StorageModule,
    BullModule.registerQueue({
      name: RETENTION_QUEUE,
    }),
  ],
  providers: [RetentionService, RetentionProcessor, RetentionScheduler],
  exports: [RetentionService],
})
export class RetentionModule {}
