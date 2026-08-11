import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { RetrievalService } from './retrieval.service';

@Module({
  imports: [PrismaModule],
  providers: [RetrievalService],
  exports: [RetrievalService],
})
export class RagModule {}
