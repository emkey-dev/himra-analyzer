import { Module } from '@nestjs/common';
import { AnalysesModule } from '../analyses/analyses.module';
import { PublicController } from './public.controller';

@Module({
  imports: [AnalysesModule],
  controllers: [PublicController],
})
export class PublicModule {}
