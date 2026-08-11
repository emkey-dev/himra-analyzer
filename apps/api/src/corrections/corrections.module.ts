import { Module } from '@nestjs/common';
import { FlowModule } from '../flow/flow.module';
import { NouchiModule } from '../nouchi/nouchi.module';
import { PrismaModule } from '../prisma/prisma.module';
import { CorrectionsController } from './corrections.controller';
import { CorrectionsService } from './corrections.service';

@Module({
  imports: [PrismaModule, FlowModule, NouchiModule],
  controllers: [CorrectionsController],
  providers: [CorrectionsService],
  exports: [CorrectionsService],
})
export class CorrectionsModule {}
