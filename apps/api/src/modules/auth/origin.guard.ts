import { CanActivate, ExecutionContext, HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { ENV, type Env } from '../../config/env';
import { ApiException } from '../../common/api-exception';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence for cookie auth, layered on SameSite=Lax:
 *  state-changing requests must come from the configured web origin (Origin, falling back to Referer).
 *  Requests with neither header (curl, server-to-server, tests) are allowed — they carry no ambient
 *  browser credentials an attacker could abuse; browsers always send Origin on cross-site POSTs.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<Request>();
    if (SAFE.has(req.method)) return true;

    const origin = req.headers.origin ?? safeOrigin(req.headers.referer);
    if (origin && origin !== new URL(this.env.WEB_ORIGIN).origin) {
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        'ORIGIN_NOT_ALLOWED',
        'This request came from an origin that is not allowed.',
      );
    }
    return true;
  }
}

function safeOrigin(referer?: string): string | undefined {
  try {
    return referer ? new URL(referer).origin : undefined;
  } catch {
    return 'invalid';
  }
}
