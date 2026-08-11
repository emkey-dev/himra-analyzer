import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { ArtistsModule } from '../artists/artists.module';
import { TracksController } from './tracks.controller';
import { TracksService } from './tracks.service';

@Module({
  imports: [ArtistsModule, AiModule],
  controllers: [TracksController],
  providers: [TracksService],
  exports: [TracksService],
})
export class TracksModule {}
