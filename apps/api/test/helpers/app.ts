import { Controller, Get, INestApplication, Param } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/common/setup-app';
import { MailService } from '../../src/modules/mail/mail.service';
import { GroupAccess } from '../../src/modules/authorization/group-access.guard';
import { PrismaService } from '../../src/prisma/prisma.service';
import type { AuthenticatedRequest } from '../../src/modules/auth/auth.types';
import { Req } from '@nestjs/common';

/** Captures outgoing mail instead of logging it. */
export class CapturingMail extends MailService {
  resets: { to: string; link: string }[] = [];
  invitations: { to: string; link: string }[] = [];
  async sendPasswordReset(to: string, link: string) {
    this.resets.push({ to, link });
  }
  async sendGroupInvitation(to: string, _g: string, link: string) {
    this.invitations.push({ to, link });
  }
}

/** Test-only routes that exercise the @GroupAccess guard (real business endpoints come in Phase 4). */
@Controller('test-groups')
export class TestGroupsController {
  @Get(':groupId/any')
  @GroupAccess()
  any(@Req() req: AuthenticatedRequest) {
    return { role: req.membership?.role, isPersonal: req.membership?.isPersonal };
  }

  @Get(':groupId/admin')
  @GroupAccess({ minRole: 'ADMIN' })
  admin(@Param('groupId') groupId: string) {
    return { ok: true, groupId };
  }
}

export interface TestContext {
  app: INestApplication;
  prisma: PrismaService;
  mail: CapturingMail;
  http: () => ReturnType<typeof request>;
  close: () => Promise<void>;
}

export async function createTestApp(): Promise<TestContext> {
  const mail = new CapturingMail();
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: [TestGroupsController],
  })
    .overrideProvider(MailService)
    .useValue(mail)
    .compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  const prisma = app.get(PrismaService);
  return { app, prisma, mail, http: () => request(app.getHttpServer()), close: () => app.close() };
}

export async function truncateAll(prisma: PrismaService) {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "TaskTag","Tag","Subtask","Task","Project","GroupInvitation","GroupMember","Group","PasswordResetToken","Session","UserSettings","User" CASCADE',
  );
}

export const cookieOf = (res: request.Response, name = 'wysp_sid'): string | undefined =>
  (res.headers['set-cookie'] as unknown as string[] | undefined)?.find((c) =>
    c.startsWith(`${name}=`),
  );

export const cookieValue = (setCookie: string) => setCookie.split(';')[0]!;
