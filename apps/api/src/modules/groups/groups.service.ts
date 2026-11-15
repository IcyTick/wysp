import { Injectable } from '@nestjs/common';
import type { GroupRole, Prisma } from '@prisma/client';
import type { GroupDetailDto, GroupMemberDto, GroupSummaryDto, InvitationDto } from '@wysp/shared';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../prisma/prisma.service';
import type { GroupMembership, SessionUser } from '../auth/auth.types';
import { AccessService } from '../authorization/access.service';
import { canLeaveWorkspace, canManageMembers, canManageWorkspace } from '../authorization/policies';
import type { ChangeRoleDto, CreateGroupDto, UpdateGroupDto } from './dto/group.dto';

const OPEN = { deletedAt: null, status: { not: 'DONE' } } satisfies Prisma.TaskWhereInput;

export const invitationInclude = {
  group: { select: { name: true } },
  invitedBy: { select: { id: true, name: true } },
} satisfies Prisma.GroupInvitationInclude;
export type InvitationRow = Prisma.GroupInvitationGetPayload<{ include: typeof invitationInclude }>;
export const toInvitationDto = (i: InvitationRow): InvitationDto => ({
  id: i.id,
  groupId: i.groupId,
  groupName: i.group.name,
  email: i.email,
  role: i.role,
  status: i.status,
  createdAt: i.createdAt.toISOString(),
  expiresAt: i.expiresAt.toISOString(),
  invitedBy: i.invitedBy,
});

@Injectable()
export class GroupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  // ───────────────────────────── queries ─────────────────────────────

  /** Every workspace the caller belongs to, personal workspace first. */
  async list(user: SessionUser): Promise<GroupSummaryDto[]> {
    const memberships = await this.prisma.groupMember.findMany({
      where: { userId: user.id },
      include: {
        group: { include: { _count: { select: { members: true, tasks: { where: OPEN } } } } },
      },
    });
    const mine = await this.prisma.task.groupBy({
      by: ['groupId'],
      where: { ...OPEN, assigneeId: user.id },
      _count: true,
    });
    const mineByGroup = new Map(mine.map((x) => [x.groupId, x._count]));
    return memberships
      .map((m) => this.summary(m.group, m.role, user.id, mineByGroup.get(m.groupId) ?? 0))
      .sort((a, b) => Number(b.isPersonal) - Number(a.isPersonal) || a.name.localeCompare(b.name));
  }

  async get(user: SessionUser, m: GroupMembership): Promise<GroupDetailDto> {
    const group = await this.prisma.group.findUniqueOrThrow({
      where: { id: m.groupId },
      include: {
        _count: { select: { members: true, tasks: { where: OPEN }, projects: true } },
        members: {
          include: { user: { select: { id: true, name: true, email: true } } },
          orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
        },
      },
    });
    const assigned = await this.prisma.task.groupBy({
      by: ['assigneeId'],
      where: { ...OPEN, groupId: m.groupId, assigneeId: { not: null } },
      _count: true,
    });
    const byUser = new Map(assigned.map((x) => [x.assigneeId!, x._count]));
    const admin = canManageMembers(m);
    const members: GroupMemberDto[] = group.members.map((x) => ({
      userId: x.userId,
      name: x.user.name,
      email: admin || x.userId === user.id ? x.user.email : null,
      role: x.role,
      joinedAt: x.joinedAt.toISOString(),
      openAssignedCount: byUser.get(x.userId) ?? 0,
    }));
    const invitations = admin
      ? (
          await this.prisma.groupInvitation.findMany({
            where: { groupId: m.groupId, status: 'PENDING', expiresAt: { gt: new Date() } },
            include: invitationInclude,
            orderBy: { createdAt: 'desc' },
          })
        ).map(toInvitationDto)
      : [];
    const mineCount = byUser.get(user.id) ?? 0;
    return {
      ...this.summary(group, m.role, user.id, mineCount),
      members,
      invitations,
      projectCount: group._count.projects,
    };
  }

  // ───────────────────────────── group commands ─────────────────────────────

  async create(user: SessionUser, dto: CreateGroupDto): Promise<GroupSummaryDto> {
    if (user.email.endsWith('@guest.wysp.local')) {
      throw ApiException.forbidden('Guest accounts cannot create groups. Please sign up or log in.');
    }
    const group = await this.prisma.group.create({
      data: {
        name: dto.name,
        description: dto.description || null,
        createdById: user.id,
        members: { create: { userId: user.id, role: 'ADMIN' } },
      },
      include: { _count: { select: { members: true, tasks: { where: OPEN } } } },
    });
    return this.summary(group, 'ADMIN', user.id, 0);
  }

  async update(m: GroupMembership, dto: UpdateGroupDto): Promise<void> {
    this.assertShared(m, 'Your personal workspace can’t be renamed here.');
    if (!canManageWorkspace(m))
      throw ApiException.forbidden('Only group admins can edit the group.');
    await this.prisma.group.update({
      where: { id: m.groupId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description || null } : {}),
      },
    });
  }

  async remove(m: GroupMembership): Promise<void> {
    this.assertShared(m, 'Your personal workspace can’t be deleted.');
    if (!canManageMembers(m))
      throw ApiException.forbidden('Only group admins can delete the group.');
    await this.prisma.group.delete({ where: { id: m.groupId } }); // cascades projects, tasks, members, invitations
  }

  // ───────────────────────────── members ─────────────────────────────

  async changeRole(m: GroupMembership, targetUserId: string, dto: ChangeRoleDto): Promise<void> {
    this.assertShared(m, 'A personal workspace has only its owner.');
    if (!canManageMembers(m)) throw ApiException.forbidden('Only group admins can change roles.');
    const target = await this.target(m.groupId, targetUserId);
    if (target.role === dto.role) return;
    if (target.role === 'ADMIN' && dto.role === 'MEMBER')
      await this.assertNotLastAdmin(
        m.groupId,
        targetUserId,
        'Make another member an admin before changing this role.',
      );
    await this.prisma.groupMember.update({
      where: { groupId_userId: { groupId: m.groupId, userId: targetUserId } },
      data: { role: dto.role },
    });
  }

  /**
   * Remove a member (admin) or leave (self). Their assigned tasks become unassigned; if nobody is left the
   * group is deleted. The last admin of a group that still has members can't go (promote someone first).
   */
  async removeMember(m: GroupMembership, targetUserId: string): Promise<{ groupDeleted: boolean }> {
    const self = m.userId === targetUserId;
    if (!self) {
      this.assertShared(m, 'A personal workspace has only its owner.');
      if (!canManageMembers(m))
        throw ApiException.forbidden('Only group admins can remove members.');
    } else if (!canLeaveWorkspace(m)) {
      throw ApiException.forbidden('You can’t leave your personal workspace.');
    }
    const target = await this.target(m.groupId, targetUserId);
    if (target.role === 'ADMIN') {
      await this.assertNotLastAdmin(
        m.groupId,
        targetUserId,
        self
          ? 'You’re the only admin. Make another member an admin before leaving.'
          : 'This is the only admin. Make another member an admin first.',
      );
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.task.updateMany({
        where: { groupId: m.groupId, assigneeId: targetUserId },
        data: { assigneeId: null },
      });
      await tx.groupMember.delete({
        where: { groupId_userId: { groupId: m.groupId, userId: targetUserId } },
      });
      const left = await tx.groupMember.count({ where: { groupId: m.groupId } });
      if (left === 0) {
        await tx.group.delete({ where: { id: m.groupId } });
        return { groupDeleted: true };
      }
      return { groupDeleted: false };
    });
  }

  // ───────────────────────────── helpers ─────────────────────────────

  private summary(
    g: {
      id: string;
      name: string;
      description: string | null;
      personalOwnerId: string | null;
      createdAt: Date;
      _count: { members: number; tasks: number };
    },
    role: GroupRole,
    _userId: string,
    assignedToMe: number,
  ): GroupSummaryDto {
    return {
      id: g.id,
      name: g.name,
      description: g.description,
      isPersonal: g.personalOwnerId !== null,
      role,
      memberCount: g._count.members,
      openTaskCount: g._count.tasks,
      assignedToMeCount: assignedToMe,
      createdAt: g.createdAt.toISOString(),
    };
  }

  private assertShared(m: GroupMembership, message: string) {
    if (m.isPersonal) throw ApiException.forbidden(message);
  }

  private async target(groupId: string, userId: string) {
    const t = await this.prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
      select: { role: true },
    });
    if (!t) throw ApiException.notFound('That person isn’t a member of this group.');
    return t;
  }

  /** Friendly pre-check; the database trigger (GroupMember_last_admin_trg) is the safety net. */
  private async assertNotLastAdmin(groupId: string, userId: string, message: string) {
    const [otherAdmins, others] = await Promise.all([
      this.prisma.groupMember.count({ where: { groupId, role: 'ADMIN', userId: { not: userId } } }),
      this.prisma.groupMember.count({ where: { groupId, userId: { not: userId } } }),
    ]);
    if (otherAdmins === 0 && others > 0) throw ApiException.conflict(message, 'LAST_ADMIN');
  }
}
