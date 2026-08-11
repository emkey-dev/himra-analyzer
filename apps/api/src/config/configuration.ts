import type { EnvVars } from './env.validation';

export interface AppConfig {
  nodeEnv: EnvVars['NODE_ENV'];
  port: number;
  apiUrl: string;
  appUrl: string;
  databaseUrl: string;
  redisUrl: string;
  jwt: {
    secret: string;
    accessExpiresIn: string;
    refreshExpiresIn: string;
  };
  s3: {
    endpoint: string;
    publicEndpoint: string;
    region: string;
    accessKey: string;
    secretKey: string;
    bucket: string;
    forcePathStyle: boolean;
  };
  upload: {
    maxBytes: number;
    maxDurationSeconds: number;
  };
  ai: {
    baseUrl: string;
    internalToken: string;
  };
  llm: {
    apiKey: string;
    baseUrl: string;
    model: string;
  };
  retention: {
    enabled: boolean;
    days: number;
  };
  logLevel: string;
}

export default (): AppConfig => {
  const portFromApiUrl = (() => {
    try {
      const url = new URL(process.env.API_URL ?? 'http://localhost:3000');
      return Number(url.port || 3000);
    } catch {
      return 3000;
    }
  })();

  const s3Endpoint = process.env.S3_ENDPOINT ?? '';

  return {
    nodeEnv: (process.env.NODE_ENV as AppConfig['nodeEnv']) ?? 'development',
    port: Number(process.env.PORT ?? portFromApiUrl),
    apiUrl: process.env.API_URL ?? 'http://localhost:3000',
    appUrl: process.env.APP_URL ?? 'http://localhost:5173',
    databaseUrl: process.env.DATABASE_URL ?? '',
    redisUrl: process.env.REDIS_URL ?? '',
    jwt: {
      secret: process.env.JWT_SECRET ?? '',
      accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
      refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
    },
    s3: {
      endpoint: s3Endpoint,
      publicEndpoint: process.env.S3_PUBLIC_ENDPOINT || s3Endpoint,
      region: process.env.S3_REGION ?? 'us-east-1',
      accessKey: process.env.S3_ACCESS_KEY ?? '',
      secretKey: process.env.S3_SECRET_KEY ?? '',
      bucket: process.env.S3_BUCKET ?? 'himra-audio',
      forcePathStyle: (process.env.S3_FORCE_PATH_STYLE ?? 'true') === 'true',
    },
    upload: {
      maxBytes: Number(process.env.MAX_UPLOAD_BYTES ?? 52_428_800),
      maxDurationSeconds: Number(process.env.MAX_AUDIO_DURATION_SECONDS ?? 600),
    },
    ai: {
      baseUrl: process.env.AI_SERVICE_URL ?? 'http://localhost:8000',
      internalToken: process.env.INTERNAL_SERVICE_TOKEN ?? '',
    },
    llm: {
      apiKey: process.env.LLM_API_KEY ?? '',
      baseUrl: process.env.LLM_BASE_URL ?? 'https://api.openai.com/v1',
      model: process.env.LLM_MODEL ?? 'gpt-4o-mini',
    },
    retention: {
      enabled: (process.env.AUDIO_RETENTION_ENABLED ?? 'true') === 'true',
      days: Number(process.env.AUDIO_RETENTION_DAYS ?? 30),
    },
    logLevel: process.env.LOG_LEVEL ?? 'info',
  };
};
