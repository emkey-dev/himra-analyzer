import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { FlowService } from './flow.service';

@Module({
  imports: [PrismaModule],
  providers: [FlowService],
  exports: [FlowService],
})
export class FlowModule {}
