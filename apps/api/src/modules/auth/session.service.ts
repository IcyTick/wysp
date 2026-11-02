import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ENV, type Env } from '../../config/env';
import { TokenService } from './token.service';
import type { SessionUser } from './auth.types';

const DAY = 86_400_000;
/** Don't write to the DB on every request: refresh `lastUsedAt`/expiry at most this often. */
const TOUCH_INTERVAL_MS = 5 * 60_000;

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async create(userId: string, meta: { userAgent?: string; ip?: string }) {
    const token = this.tokens.generate();
    const now = Date.now();
    await this.prisma.session.create({
      data: {
        userId,
        tokenHash: this.tokens.hash(token),
        expiresAt: new Date(now + this.env.SESSION_IDLE_DAYS * DAY),
        userAgent: meta.userAgent?.slice(0, 255),
        ip: meta.ip?.slice(0, 64),
      },
    });
    return { token, maxAgeMs: this.env.SESSION_ABSOLUTE_DAYS * DAY };
  }

  /** Returns the session's user, or null when unknown / revoked / idle-expired / past the absolute cap. */
  async validate(token: string): Promise<{ sessionId: string; user: SessionUser } | null> {
    const row = await this.prisma.session.findUnique({
      where: { tokenHash: this.tokens.hash(token) },
      include: { user: { select: { id: true, email: true, name: true } } },
    });
    if (!row || row.revokedAt) return null;

    const now = Date.now();
    const absoluteEnd = row.createdAt.getTime() + this.env.SESSION_ABSOLUTE_DAYS * DAY;
    if (row.expiresAt.getTime() <= now || absoluteEnd <= now) return null;

    if (now - row.lastUsedAt.getTime() > TOUCH_INTERVAL_MS) {
      await this.prisma.session.update({
        where: { id: row.id },
        data: {
          lastUsedAt: new Date(now),
          expiresAt: new Date(Math.min(now + this.env.SESSION_IDLE_DAYS * DAY, absoluteEnd)),
        },
      });
    }
    return { sessionId: row.id, user: row.user };
  }

  async revokeByToken(token: string) {
    await this.prisma.session.updateMany({
      where: { tokenHash: this.tokens.hash(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Sign out everywhere (password reset/change). */
  async revokeAllForUser(userId: string, exceptSessionId?: string) {
    await this.prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
      },
      data: { revokedAt: new Date() },
    });
  }

  /** Housekeeping for a scheduled job (Phase 4+): delete long-dead sessions. */
  purgeDead(olderThanDays = 7) {
    const cutoff = new Date(Date.now() - olderThanDays * DAY);
    return this.prisma.session.deleteMany({
      where: { OR: [{ expiresAt: { lt: cutoff } }, { revokedAt: { lt: cutoff } }] },
    });
  }
}
