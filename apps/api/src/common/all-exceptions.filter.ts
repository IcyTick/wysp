import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import type { ApiErrorBody, ApiErrorDetail, ErrorCode } from '@wysp/shared';
import { ApiException } from './api-exception';

const STATUS_TO_CODE: Record<number, ErrorCode> = {
  400: 'VALIDATION_FAILED',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  429: 'RATE_LIMITED',
};

interface Normalised {
  status: number;
  code: ErrorCode;
  message: string;
  details?: ApiErrorDetail[];
}

/**
 * ONE place that turns any thrown value into the public error shape (ApiErrorBody).
 * - Known/expected errors keep their message.
 * - Database constraint errors become 409/404 with a generic message (never raw SQL text).
 * - Anything unknown is a 500 with a generic message; the real error is logged with the request id.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const req = http.getRequest<Request & { id?: string }>();
    const res = http.getResponse<Response>();
    const n = this.normalise(exception);

    if (n.status >= 500) {
      const err = exception instanceof Error ? exception : new Error(String(exception));
      this.logger.error(
        `[${req.id}] ${req.method} ${req.originalUrl} → ${n.status}: ${err.message}`,
        err.stack,
      );
    }

    const body: ApiErrorBody = {
      statusCode: n.status,
      code: n.code,
      message: n.message,
      ...(n.details ? { details: n.details } : {}),
      requestId: req.id ?? 'unknown',
      timestamp: new Date().toISOString(),
      path: req.originalUrl,
    };
    res.status(n.status).json(body);
  }

  private normalise(e: unknown): Normalised {
    if (e instanceof ApiException) {
      return { status: e.getStatus(), code: e.code, message: e.message, details: e.details };
    }
    if (e instanceof HttpException) {
      const status = e.getStatus();
      const resp = e.getResponse();
      const raw =
        typeof resp === 'string'
          ? resp
          : ((resp as { message?: string | string[] }).message ?? e.message);
      return {
        status,
        code: STATUS_TO_CODE[status] ?? (status >= 500 ? 'INTERNAL_ERROR' : 'VALIDATION_FAILED'),
        message: Array.isArray(raw) ? raw.join('; ') : raw,
      };
    }
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      switch (e.code) {
        case 'P2002':
          return { status: 409, code: 'CONFLICT', message: 'That already exists.' };
        case 'P2025':
          return { status: 404, code: 'NOT_FOUND', message: 'We couldn’t find that.' };
        case 'P2003':
          return {
            status: 409,
            code: 'CONFLICT',
            message: 'That item is still in use or does not belong here.',
          };
        case 'P2004':
          return { status: 409, code: 'CONFLICT', message: 'That change breaks a data rule.' };
      }
    }
    // Driver-adapter errors surface Postgres SQLSTATE in `cause`/`code`: check_violation = 23514.
    const pgCode = (e as { cause?: { code?: string }; code?: string } | null)?.cause?.code;
    if (pgCode === '23514' || pgCode === '23503' || pgCode === '23505') {
      return { status: 409, code: 'CONFLICT', message: 'That change breaks a data rule.' };
    }
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong on our side. Please try again.',
    };
  }
}
