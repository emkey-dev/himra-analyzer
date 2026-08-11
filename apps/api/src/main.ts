import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import type { AppConfig } from './config/configuration';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  const config = app.get(ConfigService<AppConfig, true>);
  const port = config.get('port', { infer: true });
  const appUrl = config.get('appUrl', { infer: true });
  const nodeEnv = config.get('nodeEnv', { infer: true });

  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: [appUrl],
    credentials: true,
  });
  app.useGlobalFilters(new HttpExceptionFilter());

  const swagger = new DocumentBuilder()
    .setTitle('HIMRA AI Music Analyzer API')
    .setDescription(
      'Orchestration API for audio analysis (Phase 4: transcription + audio features)',
    )
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();

  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swagger));

  await app.listen(port);
  Logger.log(`API listening on http://localhost:${port}/api/v1`, 'Bootstrap');
  Logger.log(`Swagger on http://localhost:${port}/docs`, 'Bootstrap');
  Logger.log(`Environment: ${nodeEnv}`, 'Bootstrap');
}

void bootstrap();
