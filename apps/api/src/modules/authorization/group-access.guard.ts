import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GroupRole } from '@prisma/client';
import { ApiForbiddenResponse, ApiNotFoundResponse } from '@nestjs/swagger';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedRequest } from '../auth/auth.types';

const GROUP_ACCESS = 'wysp:groupAccess';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface GroupAccessOptions {
  /** Route param holding the group id. Default `groupId`. */
  param?: string;
  /** Minimum role. Default: any member. */
  minRole?: GroupRole;
}

/**
 * Route-level tenancy gate: `@GroupAccess({ minRole: 'ADMIN' })`.
 *  - not a member (or unknown/invalid id) → 404, so group ids can't be probed;
 *  - member with too low a role           → 403;
 *  - success                              → `req.membership` is set for services/policies.
 * Resource-level rules (e.g. "member may only update status of tasks assigned to them") are in
 * policies.ts and enforced in services, because they depend on the loaded task.
 */
@Injectable()
export class GroupAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const opts =
      this.reflector.getAllAndOverride<GroupAccessOptions>(GROUP_ACCESS, [
        ctx.getHandler(),
        ctx.getClass(),
      ]) ?? {};
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const groupId = req.params[opts.param ?? 'groupId'];
    if (typeof groupId !== 'string' || !UUID.test(groupId)) throw ApiException.notFound();

    const m = await this.prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: req.user.id } },
      select: { role: true, group: { select: { personalOwnerId: true } } },
    });
    if (!m) throw ApiException.notFound();
    if (opts.minRole === 'ADMIN' && m.role !== 'ADMIN') throw ApiException.forbidden();

    req.membership = {
      groupId,
      userId: req.user.id,
      role: m.role,
      isPersonal: m.group.personalOwnerId !== null,
    };
    return true;
  }
}

export const GroupAccess = (opts: GroupAccessOptions = {}) =>
  applyDecorators(
    SetMetadata(GROUP_ACCESS, opts),
    UseGuards(GroupAccessGuard),
    ApiNotFoundResponse({ description: 'Group does not exist or you are not a member' }),
    ApiForbiddenResponse({ description: 'Your role in this group is not sufficient' }),
  );
