import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { InsightService } from './insight.service';

@Module({
  imports: [PrismaModule],
  providers: [InsightService],
  exports: [InsightService],
})
export class InsightModule {}
