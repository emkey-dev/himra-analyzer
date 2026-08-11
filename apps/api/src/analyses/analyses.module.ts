import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { ChatModule } from '../chat/chat.module';
import { FlowModule } from '../flow/flow.module';
import { InsightModule } from '../insight/insight.module';
import { NouchiModule } from '../nouchi/nouchi.module';
import { StructureModule } from '../structure/structure.module';
import { TracksModule } from '../tracks/tracks.module';
import { AnalysesController } from './analyses.controller';
import { AnalysesService } from './analyses.service';
import { AnalysisProcessor } from './analysis.processor';
import { EngagementService } from './engagement.service';
import { LyricsEnrichmentService } from './lyrics-enrichment.service';

@Module({
  imports: [
    TracksModule,
    AiModule,
    NouchiModule,
    FlowModule,
    StructureModule,
    InsightModule,
    ChatModule,
  ],
  controllers: [AnalysesController],
  providers: [
    AnalysesService,
    AnalysisProcessor,
    EngagementService,
    LyricsEnrichmentService,
  ],
  exports: [AnalysesService, EngagementService],
})
export class AnalysesModule {}
