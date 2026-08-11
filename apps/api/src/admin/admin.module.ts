import { Module } from '@nestjs/common';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CorrectionsModule } from '../corrections/corrections.module';
import { PrismaModule } from '../prisma/prisma.module';
import { RetentionModule } from '../retention/retention.module';
import { AdminCorrectionsController } from './admin-corrections.controller';
import { AdminLexiconController } from './admin-lexicon.controller';
import { AdminLexiconService } from './admin-lexicon.service';
import { AdminMetricsController } from './admin-metrics.controller';
import { AdminMetricsService } from './admin-metrics.service';
import { AdminRetentionController } from './admin-retention.controller';

@Module({
  imports: [PrismaModule, RetentionModule, CorrectionsModule],
  controllers: [
    AdminLexiconController,
    AdminRetentionController,
    AdminMetricsController,
    AdminCorrectionsController,
  ],
  providers: [AdminLexiconService, AdminMetricsService, RolesGuard],
})
export class AdminModule {}
