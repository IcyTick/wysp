import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { AuthenticatedRequest, SessionUser } from './auth.types';

export const IS_PUBLIC = 'wysp:isPublic';
/** Opt a route OUT of the global session guard. Every route is authenticated by default. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): SessionUser =>
    ctx.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
