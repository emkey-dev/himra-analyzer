import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { AppConfig } from '../config/configuration';

export interface PutObjectInput {
  objectKey: string;
  body: Buffer;
  contentType: string;
  metadata?: Record<string, string>;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicEndpoint: string;

  constructor(private readonly config: ConfigService<AppConfig, true>) {
    const s3 = this.config.get('s3', { infer: true });
    this.bucket = s3.bucket;
    this.publicEndpoint = s3.publicEndpoint || `https://${s3.bucket}.s3.${s3.region}.amazonaws.com`;
    this.client = new S3Client({
      region: s3.region,
      ...(s3.endpoint
        ? { endpoint: s3.endpoint, forcePathStyle: s3.forcePathStyle }
        : {}),
      ...(s3.accessKey && s3.secretKey
        ? {
            credentials: {
              accessKeyId: s3.accessKey,
              secretAccessKey: s3.secretKey,
            },
          }
        : {}),
    });
  }

  getBucket(): string {
    return this.bucket;
  }

  async putObject(input: PutObjectInput): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: input.objectKey,
        Body: input.body,
        ContentType: input.contentType,
        Metadata: input.metadata,
      }),
    );
    this.logger.log(`Stored object ${input.objectKey}`);
  }

  async deleteObject(objectKey: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      }),
    );
  }

  async getSignedGetUrl(objectKey: string, expiresInSeconds = 900): Promise<string> {
    // Presign against the public endpoint so browsers can fetch locally
    const s3 = this.config.get('s3', { infer: true });
    const signingClient = new S3Client({
      region: s3.region,
      endpoint: this.publicEndpoint,
      forcePathStyle: s3.forcePathStyle,
      credentials: {
        accessKeyId: s3.accessKey,
        secretAccessKey: s3.secretKey,
      },
    });

    return getSignedUrl(
      signingClient,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      }),
      { expiresIn: expiresInSeconds },
    );
  }

  async getObjectBuffer(objectKey: string): Promise<{
    body: Buffer;
    contentType: string;
    contentLength: number;
  }> {
    const response = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      }),
    );

    const bytes = await response.Body?.transformToByteArray();
    if (!bytes) {
      throw new Error(`Empty object body for key ${objectKey}`);
    }

    return {
      body: Buffer.from(bytes),
      contentType: response.ContentType ?? 'application/octet-stream',
      contentLength: response.ContentLength ?? bytes.byteLength,
    };
  }
}
