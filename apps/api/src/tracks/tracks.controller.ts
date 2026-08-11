import {
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import type { JwtPayload } from '../auth/types/jwt-payload';
import {
  uploadTrackMetaSchema,
  type UploadTrackMeta,
} from './dto/tracks.schemas';
import { TracksService, type UploadedAudioFile } from './tracks.service';

@ApiTags('tracks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('tracks')
export class TracksController {
  constructor(private readonly tracksService: TracksService) {}

  @Get()
  @ApiOperation({ summary: 'List tracks uploaded by the current user' })
  @ApiOkResponse({ description: 'Track list' })
  list(@CurrentUser() user: JwtPayload) {
    return this.tracksService.listForUser(user.sub);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a track with signed playback URL' })
  @ApiOkResponse({ description: 'Track details' })
  getById(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.tracksService.getForUser(user.sub, id);
  }

  @Post('upload')
  @ApiOperation({ summary: 'Upload an audio track to object storage' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        title: { type: 'string' },
        artistId: { type: 'string', format: 'uuid' },
        artistName: { type: 'string' },
        rightsStatus: {
          type: 'string',
          enum: ['USER_OWNED', 'LICENSED', 'AUTHORIZED', 'DEMO', 'UNKNOWN'],
        },
      },
    },
  })
  @ApiCreatedResponse({ description: 'Track uploaded' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        files: 1,
        // Hard ceiling; service also enforces MAX_UPLOAD_BYTES
        fileSize: 100 * 1024 * 1024,
      },
    }),
  )
  upload(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: UploadedAudioFile | undefined,
    @Body(new ZodValidationPipe(uploadTrackMetaSchema)) meta: UploadTrackMeta,
  ) {
    if (!file) {
      throw new BadRequestException('Audio file is required');
    }
    return this.tracksService.upload(user.sub, file, meta);
  }
}
