import { ValidationError, ValidationPipe } from '@nestjs/common';
import type { ApiErrorDetail } from '@wysp/shared';
import { ApiException } from './api-exception';
import { HttpStatus } from '@nestjs/common';

function flatten(errors: ValidationError[], parent = ''): ApiErrorDetail[] {
  return errors.flatMap((e) => {
    const field = parent ? `${parent}.${e.property}` : e.property;
    const own = e.constraints ? [{ field, messages: Object.values(e.constraints) }] : [];
    return [...own, ...flatten(e.children ?? [], field)];
  });
}

/** Whitelist + transform; unknown properties are rejected; errors use the common error shape. */
export const validationPipe = () =>
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion: false },
    exceptionFactory: (errors) =>
      new ApiException(
        HttpStatus.BAD_REQUEST,
        'VALIDATION_FAILED',
        'Some fields need your attention.',
        flatten(errors),
      ),
  });
