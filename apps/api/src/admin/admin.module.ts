import { Module } from '@nestjs/common';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminLexiconController } from './admin-lexicon.controller';
import { AdminLexiconService } from './admin-lexicon.service';

@Module({
  imports: [PrismaModule],
  controllers: [AdminLexiconController],
  providers: [AdminLexiconService, RolesGuard],
})
export class AdminModule {}
