import { HttpException, HttpStatus } from '@nestjs/common';
import type { ApiErrorDetail, ErrorCode } from '@wysp/shared';

/** Throw this from services/guards for any expected failure. The global filter renders it. */
export class ApiException extends HttpException {
  constructor(
    status: HttpStatus,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: ApiErrorDetail[],
  ) {
    super({ code, message, details }, status);
  }

  static unauthenticated(message = 'You need to log in to continue.') {
    return new ApiException(HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED', message);
  }
  static forbidden(message = 'You do not have permission to do that.') {
    return new ApiException(HttpStatus.FORBIDDEN, 'FORBIDDEN', message);
  }
  static notFound(message = 'We couldn’t find that.') {
    return new ApiException(HttpStatus.NOT_FOUND, 'NOT_FOUND', message);
  }
  static conflict(message: string, code: ErrorCode = 'CONFLICT') {
    return new ApiException(HttpStatus.CONFLICT, code, message);
  }
  /** 409 attached to a form field, e.g. "This project name is already in use." */
  static conflictField(field: string, message: string) {
    return new ApiException(HttpStatus.CONFLICT, 'CONFLICT', message, [
      { field, messages: [message] },
    ]);
  }
}
