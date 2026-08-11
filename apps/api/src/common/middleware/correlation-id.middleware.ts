import { randomUUID } from 'node:crypto';
import type { NestMiddleware } from '@nestjs/common';
import { Injectable, Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

export const CORRELATION_HEADER = 'x-correlation-id';

@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction): void {
    const incoming = req.header(CORRELATION_HEADER);
    const correlationId =
      incoming && incoming.trim().length > 0 ? incoming.trim() : randomUUID();

    req.headers[CORRELATION_HEADER] = correlationId;
    res.setHeader(CORRELATION_HEADER, correlationId);

    const started = Date.now();
    res.on('finish', () => {
      const durationMs = Date.now() - started;
      this.logger.log(
        JSON.stringify({
          msg: 'request',
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode,
          durationMs,
          correlationId,
        }),
      );
    });

    next();
  }
}
