import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { RagModule } from '../rag/rag.module';
import { InsightService } from './insight.service';

@Module({
  imports: [PrismaModule, RagModule],
  providers: [InsightService],
  exports: [InsightService],
})
export class InsightModule {}
