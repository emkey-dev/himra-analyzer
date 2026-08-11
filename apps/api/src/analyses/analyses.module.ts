import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { FlowModule } from '../flow/flow.module';
import { InsightModule } from '../insight/insight.module';
import { NouchiModule } from '../nouchi/nouchi.module';
import { TracksModule } from '../tracks/tracks.module';
import { AnalysesController } from './analyses.controller';
import { AnalysesService } from './analyses.service';
import { AnalysisProcessor } from './analysis.processor';

@Module({
  imports: [TracksModule, AiModule, NouchiModule, FlowModule, InsightModule],
  controllers: [AnalysesController],
  providers: [AnalysesService, AnalysisProcessor],
  exports: [AnalysesService],
})
export class AnalysesModule {}
