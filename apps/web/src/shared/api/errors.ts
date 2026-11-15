import type { ApiErrorDetail, ErrorCode } from '@wysp/shared';

/** Any non-2xx response. `code` and `details` mirror the API's ApiErrorBody, so UI can branch on codes. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode | 'NETWORK';
  readonly details: ApiErrorDetail[];
  readonly requestId?: string;

  constructor(
    status: number,
    code: ErrorCode | 'NETWORK',
    message: string,
    details: ApiErrorDetail[] = [],
    requestId?: string,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }

  /** First message for a form field, e.g. `err.fieldMessage('email')`. */
  fieldMessage(field: string): string | undefined {
    return this.details.find((d) => d.field === field)?.messages[0];
  }
}
