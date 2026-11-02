import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ENV, type Env } from '../../config/env';
import { ApiException } from '../../common/api-exception';
import { IS_PUBLIC } from './decorators';
import { SessionService } from './session.service';
import type { AuthenticatedRequest } from './auth.types';

/** Global guard: deny by default. Routes opt out with @Public(). Attaches `req.user` and `req.sessionId`. */
@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]))
      return true;

    const req = ctx
      .switchToHttp()
      .getRequest<AuthenticatedRequest & { cookies?: Record<string, string> }>();
    const token = req.cookies?.[this.env.SESSION_COOKIE_NAME];
    const found = typeof token === 'string' && token ? await this.sessions.validate(token) : null;
    if (!found) throw ApiException.unauthenticated();

    req.user = found.user;
    req.sessionId = found.sessionId;
    return true;
  }
}
