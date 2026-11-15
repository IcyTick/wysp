import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ApiUser } from '@wysp/shared';
import { ApiException } from '../../common/api-exception';
import { ENV, type Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { PasswordService } from './password.service';
import { SessionService } from './session.service';
import { TokenService } from './token.service';
import type { ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from './dto/auth.dto';

export interface SessionMeta {
  userAgent?: string;
  ip?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly sessions: SessionService,
    private readonly mail: MailService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Creates the user, default settings and their personal workspace atomically, then signs them in. */
  async register(dto: RegisterDto, meta: SessionMeta) {
    const passwordHash = await this.passwords.hash(dto.password); // outside the transaction: it is slow by design
    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: { email: dto.email, name: dto.name, passwordHash, settings: { create: {} } },
        });
        const workspace = await tx.group.create({
          data: {
            name: 'Personal workspace',
            personalOwnerId: created.id,
            createdById: created.id,
            members: { create: { userId: created.id, role: 'ADMIN' } },
          },
        });
        return this.toApiUser(created, workspace.id);
      });
      return { user, session: await this.sessions.create(user.id, meta) };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw ApiException.conflict('An account with this email already exists.', 'EMAIL_TAKEN');
      }
      throw e;
    }
  }

  async login(dto: LoginDto, meta: SessionMeta) {
    const found = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: { personalWorkspace: { select: { id: true } } },
    });
    const ok = found ? await this.passwords.verify(found.passwordHash, dto.password) : false;
    if (!found || !ok) {
      if (!found) await this.passwords.verifyAgainstDummy(dto.password); // equalise timing
      throw new ApiException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'That email and password don’t match.',
      );
    }
    return {
      user: this.toApiUser(found, found.personalWorkspace?.id ?? ''),
      session: await this.sessions.create(found.id, meta),
    };
  }

  /** Signs in or creates an ephemeral guest user account and returns a guest session. */
  async guest(meta: SessionMeta) {
    const randomId = Math.random().toString(36).substring(2, 10);
    const email = `guest-${randomId}@guest.wysp.local`;
    const name = 'Guest';
    const passwordHash = await this.passwords.hash(Math.random().toString(36));
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: { email, name, passwordHash, settings: { create: {} } },
      });
      const workspace = await tx.group.create({
        data: {
          name: 'Personal workspace',
          personalOwnerId: created.id,
          createdById: created.id,
          members: { create: { userId: created.id, role: 'ADMIN' } },
        },
      });
      return this.toApiUser(created, workspace.id);
    });
    return { user, session: await this.sessions.create(user.id, meta) };
  }

  /** Always succeeds from the caller's view (no account enumeration). */
  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });
    if (!user) return;
    const token = this.tokens.generate();
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: this.tokens.hash(token),
        expiresAt: new Date(Date.now() + this.env.PASSWORD_RESET_TTL_MINUTES * 60_000),
      },
    });
    await this.mail.sendPasswordReset(
      dto.email,
      `${this.env.WEB_ORIGIN}/reset-password?token=${token}`,
    );
  }

  async resetPassword(dto: ResetPasswordDto) {
    const row = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: this.tokens.hash(dto.token) },
    });
    if (!row || row.usedAt || row.expiresAt.getTime() <= Date.now()) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        'INVALID_TOKEN',
        'This reset link is invalid or has expired.',
      );
    }
    const passwordHash = await this.passwords.hash(dto.password);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: row.userId }, data: { passwordHash } }),
      this.prisma.passwordResetToken.updateMany({
        where: { userId: row.userId, usedAt: null },
        data: { usedAt: new Date() },
      }),
    ]);
    await this.sessions.revokeAllForUser(row.userId); // a reset signs every device out
  }

  private toApiUser(
    u: { id: string; email: string; name: string },
    personalWorkspaceId: string,
  ): ApiUser {
    return { id: u.id, email: u.email, name: u.name, personalWorkspaceId };
  }
}
