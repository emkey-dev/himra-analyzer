import { createHash, randomUUID } from 'crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AnalysisStatus, type RightsStatus, type Track } from '@prisma/client';
import FileType from 'file-type';
import { parseBuffer } from 'music-metadata';
import { AiClientService } from '../ai/ai-client.service';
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

export type UploadTrackResult = {
  duplicate: boolean;
  matchType: 'checksum' | 'fingerprint' | null;
  track: Awaited<ReturnType<TracksService['createTrackRecord']>>;
  analysis: {
    id: string;
    status: AnalysisStatus;
    progress: number;
  } | null;
  message: string;
};

@Injectable()
export class TracksService {
  private readonly logger = new Logger(TracksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly artists: ArtistsService,
    private readonly config: ConfigService<AppConfig, true>,
    private readonly ai: AiClientService,
  ) {}

  async listForUser(userId: string) {
    const tracks = await this.prisma.track.findMany({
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

    const checksums = tracks
      .map((track) => track.audioFiles[0]?.checksumSha256)
      .filter((value): value is string => Boolean(value));
    const fingerprints = tracks
      .map((track) => track.audioFiles[0]?.chromaprintFingerprint)
      .filter((value): value is string => Boolean(value));

    const completed = await this.prisma.analysis.findMany({
      where: {
        status: AnalysisStatus.COMPLETED,
        OR: [
          ...(checksums.length
            ? [
                {
                  track: {
                    audioFiles: {
                      some: {
                        checksumSha256: { in: checksums },
                        deletedAt: null,
                      },
                    },
                  },
                },
              ]
            : []),
          ...(fingerprints.length
            ? [
                {
                  track: {
                    audioFiles: {
                      some: {
                        chromaprintFingerprint: { in: fingerprints },
                        deletedAt: null,
                      },
                    },
                  },
                },
              ]
            : []),
          {
            trackId: { in: tracks.map((track) => track.id) },
          },
        ],
      },
      select: {
        id: true,
        trackId: true,
        completedAt: true,
        track: {
          select: {
            audioFiles: {
              where: { deletedAt: null },
              take: 1,
              orderBy: { createdAt: 'desc' },
              select: {
                checksumSha256: true,
                chromaprintFingerprint: true,
              },
            },
          },
        },
      },
      orderBy: { completedAt: 'desc' },
    });

    const byTrackId = new Map<string, string>();
    const byChecksum = new Map<string, string>();
    const byFingerprint = new Map<string, string>();
    for (const row of completed) {
      if (!byTrackId.has(row.trackId)) {
        byTrackId.set(row.trackId, row.id);
      }
      const audio = row.track.audioFiles[0];
      if (audio?.checksumSha256 && !byChecksum.has(audio.checksumSha256)) {
        byChecksum.set(audio.checksumSha256, row.id);
      }
      if (
        audio?.chromaprintFingerprint &&
        !byFingerprint.has(audio.chromaprintFingerprint)
      ) {
        byFingerprint.set(audio.chromaprintFingerprint, row.id);
      }
    }

    return tracks.map((track) => {
      const audio = track.audioFiles[0];
      const existingAnalysisId =
        byTrackId.get(track.id) ??
        (audio?.checksumSha256
          ? byChecksum.get(audio.checksumSha256)
          : undefined) ??
        (audio?.chromaprintFingerprint
          ? byFingerprint.get(audio.chromaprintFingerprint)
          : undefined) ??
        null;
      return { ...track, existingAnalysisId };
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
      throw new NotFoundException('Morceau introuvable');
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
  ): Promise<UploadTrackResult> {
    const uploadLimits = this.config.get('upload', { infer: true });
    if (file.size > uploadLimits.maxBytes) {
      throw new PayloadTooLargeException(
        `Fichier trop volumineux (max ${uploadLimits.maxBytes} octets)`,
      );
    }

    const extension = getExtension(file.originalname);
    if (!isAllowedExtension(extension)) {
      throw new UnsupportedMediaTypeException(
        `Extension non supportée .${extension || 'inconnue'}`,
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
        `Type MIME non autorisé pour .${extension}`,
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
          `Durée audio supérieure à ${uploadLimits.maxDurationSeconds}s`,
        );
      }

      if (durationSeconds !== undefined && durationSeconds <= 0) {
        throw new BadRequestException('Fichier audio invalide ou corrompu');
      }
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof UnsupportedMediaTypeException ||
        error instanceof PayloadTooLargeException
      ) {
        throw error;
      }
      throw new BadRequestException(
        'Impossible de lire le fichier audio (corrompu ?)',
      );
    }

    const checksumSha256 = createHash('sha256')
      .update(file.buffer)
      .digest('hex');

    const checksumHit = await this.prisma.audioFile.findFirst({
      where: { checksumSha256, deletedAt: null },
      include: {
        track: {
          include: {
            artist: true,
            audioFiles: {
              where: { deletedAt: null },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    if (checksumHit) {
      return this.handleDuplicateMatch({
        userId,
        file,
        meta,
        durationSeconds,
        sampleRate,
        channels,
        extension,
        contentType: detectedMime ?? declaredMime,
        checksumSha256,
        chromaprintFingerprint: checksumHit.chromaprintFingerprint,
        fingerprintRaw: checksumHit.fingerprintRaw,
        fingerprintDuration: checksumHit.fingerprintDuration,
        matchType: 'checksum',
        sourceAudio: checksumHit,
      });
    }

    let chromaprintFingerprint: string | null = null;
    let fingerprintRaw: string | null = null;
    let fingerprintDuration: number | null = null;

    try {
      const fp = await this.ai.fingerprintBuffer(
        file.buffer,
        file.originalname,
      );
      chromaprintFingerprint = fp.fingerprint;
      fingerprintRaw = fp.fingerprint_raw.join(',');
      fingerprintDuration = fp.duration;

      const fingerprintHit = await this.findFingerprintMatch({
        fingerprint: chromaprintFingerprint,
        fingerprintRaw,
        duration: fingerprintDuration,
      });

      if (fingerprintHit) {
        return this.handleDuplicateMatch({
          userId,
          file,
          meta,
          durationSeconds,
          sampleRate,
          channels,
          extension,
          contentType: detectedMime ?? declaredMime,
          checksumSha256,
          chromaprintFingerprint,
          fingerprintRaw,
          fingerprintDuration,
          matchType: 'fingerprint',
          sourceAudio: fingerprintHit,
        });
      }
    } catch (error) {
      this.logger.warn(
        `Empreinte Chromaprint indisponible, upload sans dédoublonnage sonore: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    const track = await this.createTrackRecord({
      userId,
      file,
      meta,
      durationSeconds,
      sampleRate,
      channels,
      extension,
      contentType: detectedMime ?? declaredMime,
      checksumSha256,
      chromaprintFingerprint,
      fingerprintRaw,
      fingerprintDuration,
      reuseObjectKey: null,
    });

    return {
      duplicate: false,
      matchType: null,
      track,
      analysis: null,
      message: 'Morceau importé — lancez une analyse.',
    };
  }

  private async findFingerprintMatch(input: {
    fingerprint: string;
    fingerprintRaw: string;
    duration: number;
  }) {
    const exact = await this.prisma.audioFile.findFirst({
      where: {
        deletedAt: null,
        chromaprintFingerprint: input.fingerprint,
      },
      include: {
        track: {
          include: {
            artist: true,
            audioFiles: {
              where: { deletedAt: null },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    if (exact) {
      return exact;
    }

    const duration = input.duration;
    const window = Math.max(3, duration * 0.08);
    const candidates = await this.prisma.audioFile.findMany({
      where: {
        deletedAt: null,
        fingerprintRaw: { not: null },
        fingerprintDuration: {
          gte: duration - window,
          lte: duration + window,
        },
      },
      include: {
        track: {
          include: {
            artist: true,
            audioFiles: {
              where: { deletedAt: null },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
      },
      take: 40,
      orderBy: { createdAt: 'asc' },
    });

    for (const candidate of candidates) {
      if (!candidate.fingerprintRaw || !candidate.chromaprintFingerprint) {
        continue;
      }
      try {
        const cmp = await this.ai.compareFingerprints({
          durationA: input.duration,
          fingerprintA: input.fingerprint,
          fingerprintRawA: input.fingerprintRaw,
          durationB: candidate.fingerprintDuration ?? input.duration,
          fingerprintB: candidate.chromaprintFingerprint,
          fingerprintRawB: candidate.fingerprintRaw,
        });
        if (cmp.matched) {
          return candidate;
        }
      } catch (error) {
        this.logger.warn(
          `Comparaison empreinte impossible: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    return null;
  }

  private async handleDuplicateMatch(input: {
    userId: string;
    file: UploadedAudioFile;
    meta: UploadTrackMeta;
    durationSeconds?: number;
    sampleRate?: number;
    channels?: number;
    extension: string;
    contentType: string;
    checksumSha256: string;
    chromaprintFingerprint: string | null;
    fingerprintRaw: string | null;
    fingerprintDuration: number | null;
    matchType: 'checksum' | 'fingerprint';
    sourceAudio: {
      id: string;
      objectKey: string;
      trackId: string;
      chromaprintFingerprint: string | null;
      fingerprintRaw: string | null;
      fingerprintDuration: number | null;
      track: {
        id: string;
        uploadedById: string;
        artist: unknown;
        audioFiles: unknown[];
      };
    };
  }): Promise<UploadTrackResult> {
    const fingerprint =
      input.chromaprintFingerprint ??
      input.sourceAudio.chromaprintFingerprint;

    const sourceCompleted =
      (await this.prisma.analysis.findFirst({
        where: {
          trackId: input.sourceAudio.trackId,
          status: AnalysisStatus.COMPLETED,
        },
        orderBy: { completedAt: 'desc' },
      })) ??
      (await this.prisma.analysis.findFirst({
        where: {
          status: AnalysisStatus.COMPLETED,
          track: {
            audioFiles: {
              some: {
                checksumSha256: input.checksumSha256,
                deletedAt: null,
              },
            },
          },
        },
        orderBy: { completedAt: 'desc' },
      })) ??
      (fingerprint
        ? await this.prisma.analysis.findFirst({
            where: {
              status: AnalysisStatus.COMPLETED,
              track: {
                audioFiles: {
                  some: {
                    chromaprintFingerprint: fingerprint,
                    deletedAt: null,
                  },
                },
              },
            },
            orderBy: { completedAt: 'desc' },
          })
        : null);

    if (input.sourceAudio.track.uploadedById === input.userId) {
      const existingTrack = await this.prisma.track.findFirst({
        where: { id: input.sourceAudio.trackId, uploadedById: input.userId },
        include: {
          artist: true,
          audioFiles: {
            where: { deletedAt: null },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      });
      if (!existingTrack) {
        throw new NotFoundException('Morceau source introuvable');
      }

      return {
        duplicate: true,
        matchType: input.matchType,
        track: existingTrack,
        analysis: sourceCompleted
          ? {
              id: sourceCompleted.id,
              status: sourceCompleted.status,
              progress: sourceCompleted.progress,
            }
          : null,
        message: sourceCompleted
          ? 'Cette chanson est déjà analysée — résultats du catalogue.'
          : 'Cette chanson est déjà dans votre bibliothèque.',
      };
    }

    const track = await this.createTrackRecord({
      userId: input.userId,
      file: input.file,
      meta: input.meta,
      durationSeconds: input.durationSeconds,
      sampleRate: input.sampleRate,
      channels: input.channels,
      extension: input.extension,
      contentType: input.contentType,
      checksumSha256: input.checksumSha256,
      chromaprintFingerprint: fingerprint,
      fingerprintRaw:
        input.fingerprintRaw ?? input.sourceAudio.fingerprintRaw,
      fingerprintDuration:
        input.fingerprintDuration ?? input.sourceAudio.fingerprintDuration,
      reuseObjectKey: null,
    });

    if (!sourceCompleted) {
      return {
        duplicate: true,
        matchType: input.matchType,
        track,
        analysis: null,
        message:
          'Chanson reconnue mais pas encore analysée — vous pouvez lancer une analyse.',
      };
    }

    // Pas de clone : tout le monde lit la même analyse catalogue
    return {
      duplicate: true,
      matchType: input.matchType,
      track,
      analysis: {
        id: sourceCompleted.id,
        status: sourceCompleted.status,
        progress: sourceCompleted.progress,
      },
      message:
        'Chanson déjà analysée — résultats du catalogue (aucune nouvelle analyse).',
    };
  }

  async createTrackRecord(input: {
    userId: string;
    file: UploadedAudioFile;
    meta: UploadTrackMeta;
    durationSeconds?: number;
    sampleRate?: number;
    channels?: number;
    extension: string;
    contentType: string;
    checksumSha256: string;
    chromaprintFingerprint: string | null;
    fingerprintRaw: string | null;
    fingerprintDuration: number | null;
    reuseObjectKey: string | null;
  }) {
    const artist = input.meta.artistId
      ? await this.artists.getById(input.meta.artistId)
      : await this.artists.findOrCreateByName(
          input.meta.artistName ?? 'Artiste inconnu',
          'CI',
        );

    const title =
      input.meta.title?.trim() ||
      input.file.originalname.replace(/\.[^.]+$/, '').trim() ||
      'Morceau sans titre';

    const rightsStatus = (input.meta.rightsStatus ?? 'UNKNOWN') as RightsStatus;
    const objectKey =
      input.reuseObjectKey ??
      `tracks/${input.userId}/${randomUUID()}.${input.extension}`;

    if (!input.reuseObjectKey) {
      await this.storage.putObject({
        objectKey,
        body: input.file.buffer,
        contentType: input.contentType,
        metadata: {
          uploadedBy: input.userId,
          originalFilename: input.file.originalname,
        },
      });
    }

    try {
      return await this.prisma.track.create({
        data: {
          title,
          artistId: artist.id,
          uploadedById: input.userId,
          rightsStatus,
          ...(input.durationSeconds !== undefined
            ? { durationSeconds: input.durationSeconds }
            : {}),
          audioFiles: {
            create: {
              bucket: this.storage.getBucket(),
              objectKey,
              originalFilename: input.file.originalname,
              mimeType: input.contentType,
              extension: input.extension,
              sizeBytes: input.file.size,
              checksumSha256: input.checksumSha256,
              chromaprintFingerprint: input.chromaprintFingerprint,
              fingerprintRaw: input.fingerprintRaw,
              fingerprintDuration: input.fingerprintDuration,
              ...(input.durationSeconds !== undefined
                ? { durationSeconds: input.durationSeconds }
                : {}),
              ...(input.sampleRate !== undefined
                ? { sampleRate: input.sampleRate }
                : {}),
              ...(input.channels !== undefined
                ? { channels: input.channels }
                : {}),
            },
          },
        },
        include: {
          artist: true,
          audioFiles: true,
        },
      });
    } catch (error) {
      if (!input.reuseObjectKey) {
        await this.storage.deleteObject(objectKey).catch(() => undefined);
      }
      throw error;
    }
  }

  async assertOwned(userId: string, trackId: string): Promise<Track> {
    const track = await this.prisma.track.findFirst({
      where: { id: trackId, uploadedById: userId },
    });
    if (!track) {
      throw new NotFoundException('Morceau introuvable');
    }
    return track;
  }
}
