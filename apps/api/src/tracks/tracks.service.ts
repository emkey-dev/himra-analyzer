import { createHash, randomUUID } from 'crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { RightsStatus, Track } from '@prisma/client';
import FileType from 'file-type';
import { parseBuffer } from 'music-metadata';
import type { AppConfig } from '../config/configuration';
import { PrismaService } from '../prisma/prisma.service';
import { ArtistsService } from '../artists/artists.service';
import { StorageService } from '../storage/storage.service';
import {
  EXTENSION_MIME_MAP,
  getExtension,
  isAllowedExtension,
} from '../storage/audio-formats';
import type { UploadTrackMeta } from './dto/tracks.schemas';

export interface UploadedAudioFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

@Injectable()
export class TracksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly artists: ArtistsService,
    private readonly config: ConfigService<AppConfig, true>,
  ) {}

  async listForUser(userId: string) {
    return this.prisma.track.findMany({
      where: { uploadedById: userId },
      include: {
        artist: true,
        audioFiles: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getForUser(userId: string, trackId: string) {
    const track = await this.prisma.track.findFirst({
      where: { id: trackId, uploadedById: userId },
      include: {
        artist: true,
        album: true,
        audioFiles: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!track) {
      throw new NotFoundException('Track not found');
    }

    const latest = track.audioFiles[0];
    const playbackUrl = latest
      ? await this.storage.getSignedGetUrl(latest.objectKey)
      : null;

    return { ...track, playbackUrl };
  }

  async upload(
    userId: string,
    file: UploadedAudioFile,
    meta: UploadTrackMeta,
  ) {
    const uploadLimits = this.config.get('upload', { infer: true });
    if (file.size > uploadLimits.maxBytes) {
      throw new PayloadTooLargeException(
        `File exceeds max size of ${uploadLimits.maxBytes} bytes`,
      );
    }

    const extension = getExtension(file.originalname);
    if (!isAllowedExtension(extension)) {
      throw new UnsupportedMediaTypeException(
        `Unsupported extension .${extension || 'unknown'}`,
      );
    }

    const detected = await FileType.fromBuffer(file.buffer);
    const declaredMime = file.mimetype.toLowerCase();
    const allowedMimes = EXTENSION_MIME_MAP[extension];
    const detectedMime = detected?.mime.toLowerCase();

    const mimeOk =
      allowedMimes.includes(declaredMime) ||
      (detectedMime !== undefined && allowedMimes.includes(detectedMime));

    if (!mimeOk) {
      throw new UnsupportedMediaTypeException(
        `MIME type not allowed for .${extension}`,
      );
    }

    let durationSeconds: number | undefined;
    let sampleRate: number | undefined;
    let channels: number | undefined;

    try {
      const metadata = await parseBuffer(
        file.buffer,
        detectedMime ?? declaredMime,
      );
      durationSeconds = metadata.format.duration;
      sampleRate = metadata.format.sampleRate;
      channels = metadata.format.numberOfChannels;

      if (
        durationSeconds !== undefined &&
        durationSeconds > uploadLimits.maxDurationSeconds
      ) {
        throw new BadRequestException(
          `Audio duration exceeds max of ${uploadLimits.maxDurationSeconds}s`,
        );
      }

      if (durationSeconds !== undefined && durationSeconds <= 0) {
        throw new BadRequestException('Invalid or corrupt audio file');
      }
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof UnsupportedMediaTypeException ||
        error instanceof PayloadTooLargeException
      ) {
        throw error;
      }
      throw new BadRequestException('Unable to parse audio file (corrupt?)');
    }

    const artist = meta.artistId
      ? await this.artists.getById(meta.artistId)
      : await this.artists.findOrCreateByName(
          meta.artistName ?? 'Unknown Artist',
          'CI',
        );

    const title =
      meta.title?.trim() ||
      file.originalname.replace(/\.[^.]+$/, '').trim() ||
      'Untitled track';

    const rightsStatus = (meta.rightsStatus ?? 'UNKNOWN') as RightsStatus;
    const checksumSha256 = createHash('sha256').update(file.buffer).digest('hex');
    const objectKey = `tracks/${userId}/${randomUUID()}.${extension}`;
    const contentType = detectedMime ?? declaredMime;

    await this.storage.putObject({
      objectKey,
      body: file.buffer,
      contentType,
      metadata: {
        uploadedBy: userId,
        originalFilename: file.originalname,
      },
    });

    try {
      const track = await this.prisma.track.create({
        data: {
          title,
          artistId: artist.id,
          uploadedById: userId,
          rightsStatus,
          ...(durationSeconds !== undefined ? { durationSeconds } : {}),
          audioFiles: {
            create: {
              bucket: this.storage.getBucket(),
              objectKey,
              originalFilename: file.originalname,
              mimeType: contentType,
              extension,
              sizeBytes: file.size,
              checksumSha256,
              ...(durationSeconds !== undefined ? { durationSeconds } : {}),
              ...(sampleRate !== undefined ? { sampleRate } : {}),
              ...(channels !== undefined ? { channels } : {}),
            },
          },
        },
        include: {
          artist: true,
          audioFiles: true,
        },
      });

      return track;
    } catch (error) {
      await this.storage.deleteObject(objectKey).catch(() => undefined);
      throw error;
    }
  }

  async assertOwned(userId: string, trackId: string): Promise<Track> {
    const track = await this.prisma.track.findFirst({
      where: { id: trackId, uploadedById: userId },
    });
    if (!track) {
      throw new NotFoundException('Track not found');
    }
    return track;
  }
}
