import { Module } from '@nestjs/common';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { RetentionModule } from '../retention/retention.module';
import { AdminLexiconController } from './admin-lexicon.controller';
import { AdminLexiconService } from './admin-lexicon.service';
import { AdminRetentionController } from './admin-retention.controller';

@Module({
  imports: [PrismaModule, RetentionModule],
  controllers: [AdminLexiconController, AdminRetentionController],
  providers: [AdminLexiconService, RolesGuard],
})
export class AdminModule {}
