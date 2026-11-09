import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ENV, type Env } from './config/env';
import { EnvModule } from './config/env.module';
import { HealthController } from './health/health.controller';
import { AuthModule } from './modules/auth/auth.module';
import { OriginGuard } from './modules/auth/origin.guard';
import { SessionAuthGuard } from './modules/auth/session-auth.guard';
import { AuthorizationModule } from './modules/authorization/authorization.module';
import { GroupsModule } from './modules/groups/groups.module';
import { MailModule } from './modules/mail/mail.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { UsersModule } from './modules/users/users.module';
import { PrismaModule } from './prisma/prisma.module';

/**
 * Global guards run in this order for every route:
 *   1. ThrottlerGuard    — rate limit (stricter per-route overrides on credential endpoints)
 *   2. OriginGuard       — CSRF origin check for state-changing requests
 *   3. SessionAuthGuard  — authentication (deny by default; @Public() opts out)
 * Route-level @GroupAccess() then enforces workspace membership/role.
 *
 * Business modules: tasks, projects, groups (+ memberships, invitations). Search and settings come later.
 */
@Module({
  imports: [
    EnvModule,
    PrismaModule,
    MailModule,
    AuthorizationModule,
    ThrottlerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => [
        { name: 'default', ttl: 60_000, limit: env.THROTTLE_DEFAULT_LIMIT },
      ],
    }),
    AuthModule,
    UsersModule,
    TasksModule,
    ProjectsModule,
    GroupsModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: SessionAuthGuard },
  ],
})
export class AppModule {}
