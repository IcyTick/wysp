import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { InvitationDto } from '@wysp/shared';
import { ApiException } from '../../common/api-exception';
import { ENV, type Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import type { GroupMembership, SessionUser } from '../auth/auth.types';
import { TokenService } from '../auth/token.service';
import { canManageMembers } from '../authorization/policies';
import { MailService } from '../mail/mail.service';
import type { InviteMemberDto } from './dto/group.dto';
import { invitationInclude, toInvitationDto, type InvitationRow } from './groups.service';

const DAY = 86_400_000;

@Injectable()
export class InvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly mail: MailService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  // ───────────────────────────── admin side ─────────────────────────────

  /** One row per (group, email): re-inviting resets it to PENDING with a fresh token and expiry. */
  async invite(
    user: SessionUser,
    m: GroupMembership,
    dto: InviteMemberDto,
  ): Promise<InvitationDto> {
    if (m.isPersonal) throw ApiException.forbidden('A personal workspace can’t be shared.');
    if (user.email.endsWith('@guest.wysp.local'))
      throw ApiException.forbidden('Guest accounts cannot invite members. Please sign up or log in.');
    if (!canManageMembers(m)) throw ApiException.forbidden('Only group admins can invite people.');

    const existing = await this.prisma.groupMember.findFirst({
      where: { groupId: m.groupId, user: { email: dto.email } },
      select: { userId: true },
    });
    if (existing)
      throw new ApiException(
        HttpStatus.CONFLICT,
        'ALREADY_MEMBER',
        'That person is already a member of this group.',
        [{ field: 'email', messages: ['That person is already a member of this group.'] }],
      );

    const token = this.tokens.generate();
    const data = {
      role: dto.role ?? 'MEMBER',
      status: 'PENDING' as const,
      tokenHash: this.tokens.hash(token),
      invitedById: user.id,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + this.env.INVITATION_TTL_DAYS * DAY),
      respondedAt: null,
    };
    const row = await this.prisma.groupInvitation.upsert({
      where: { groupId_email: { groupId: m.groupId, email: dto.email } },
      create: { groupId: m.groupId, email: dto.email, ...data },
      update: data,
      include: invitationInclude,
    });
    await this.mail.sendGroupInvitation(
      dto.email,
      row.group.name,
      `${this.env.WEB_ORIGIN}/invitations/${token}`,
    );
    return toInvitationDto(row);
  }

  async revoke(m: GroupMembership, invitationId: string): Promise<void> {
    if (!canManageMembers(m))
      throw ApiException.forbidden('Only group admins can cancel invitations.');
    const res = await this.prisma.groupInvitation.updateMany({
      where: { id: invitationId, groupId: m.groupId, status: 'PENDING' },
      data: { status: 'REVOKED', respondedAt: new Date() },
    });
    if (res.count === 0) throw ApiException.notFound('We couldn’t find that invitation.');
  }

  // ───────────────────────────── invitee side ─────────────────────────────

  /** Pending, unexpired invitations addressed to the caller's email. */
  async mine(user: SessionUser): Promise<InvitationDto[]> {
    const rows = await this.prisma.groupInvitation.findMany({
      where: { email: user.email, status: 'PENDING', expiresAt: { gt: new Date() } },
      include: invitationInclude,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toInvitationDto);
  }

  async preview(user: SessionUser, token: string): Promise<InvitationDto> {
    return toInvitationDto(await this.byToken(user, token));
  }

  acceptByToken = async (user: SessionUser, token: string) =>
    this.accept(user, await this.byToken(user, token));

  async acceptById(user: SessionUser, id: string) {
    return this.accept(user, await this.ownRow(user, id));
  }

  async declineById(user: SessionUser, id: string): Promise<void> {
    const row = await this.ownRow(user, id);
    await this.prisma.groupInvitation.update({
      where: { id: row.id },
      data: { status: 'DECLINED', respondedAt: new Date() },
    });
  }

  // ───────────────────────────── helpers ─────────────────────────────

  private async accept(user: SessionUser, row: InvitationRow): Promise<{ groupId: string }> {
    if (user.email.endsWith('@guest.wysp.local')) {
      throw ApiException.forbidden('Guest accounts cannot join groups. Please sign up or log in.');
    }
    await this.prisma.$transaction([
      this.prisma.groupMember.upsert({
        where: { groupId_userId: { groupId: row.groupId, userId: user.id } },
        create: { groupId: row.groupId, userId: user.id, role: row.role },
        update: {}, // already a member (e.g. joined via another route): never downgrade/upgrade silently
      }),
      this.prisma.groupInvitation.update({
        where: { id: row.id },
        data: { status: 'ACCEPTED', respondedAt: new Date() },
      }),
    ]);
    return { groupId: row.groupId };
  }

  private async byToken(user: SessionUser, token: string): Promise<InvitationRow> {
    const row = await this.prisma.groupInvitation.findUnique({
      where: { tokenHash: this.tokens.hash(token) },
      include: invitationInclude,
    });
    if (!row)
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        'INVALID_TOKEN',
        'This invitation link isn’t valid.',
      );
    return this.usable(user, row);
  }

  private async ownRow(user: SessionUser, id: string): Promise<InvitationRow> {
    const row = await this.prisma.groupInvitation.findFirst({
      where: { id, email: user.email },
      include: invitationInclude,
    });
    if (!row) throw ApiException.notFound('We couldn’t find that invitation.'); // others' invitations are not revealed
    return this.usable(user, row);
  }

  private usable(user: SessionUser, row: InvitationRow): InvitationRow {
    if (row.email !== user.email)
      throw ApiException.forbidden(
        'This invitation was sent to a different email address. Log in with that address to accept it.',
      );
    if (row.status !== 'PENDING')
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        'INVALID_TOKEN',
        'This invitation is no longer active.',
      );
    if (row.expiresAt.getTime() <= Date.now())
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        'INVITATION_EXPIRED',
        'This invitation has expired. Ask the group admin to send a new one.',
      );
    return row;
  }
}
