import { Injectable } from '@nestjs/common';
import type { GroupRole } from '@prisma/client';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../prisma/prisma.service';
import type { GroupMembership } from '../auth/auth.types';

/** Resolves "what is this user's role in this workspace?" for services (the guard does the same for routes). */
@Injectable()
export class AccessService {
  constructor(private readonly prisma: PrismaService) {}

  async membership(userId: string, groupId: string): Promise<GroupMembership | null> {
    const m = await this.prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
      select: { role: true, group: { select: { personalOwnerId: true } } },
    });
    return m
      ? { groupId, userId, role: m.role, isPersonal: m.group.personalOwnerId !== null }
      : null;
  }

  /** Non-members get 404 (the workspace's existence is not revealed); too-low role gets 403. */
  async require(userId: string, groupId: string, minRole?: GroupRole): Promise<GroupMembership> {
    const m = await this.membership(userId, groupId);
    if (!m) throw ApiException.notFound();
    if (minRole === 'ADMIN' && m.role !== 'ADMIN') throw ApiException.forbidden();
    return m;
  }

  async personalWorkspaceId(userId: string): Promise<string> {
    const g = await this.prisma.group.findUnique({
      where: { personalOwnerId: userId },
      select: { id: true },
    });
    if (!g) throw ApiException.notFound('Personal workspace missing.');
    return g.id;
  }
}
