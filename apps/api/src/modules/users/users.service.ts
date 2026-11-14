import { Injectable } from '@nestjs/common';
import { ThemePreference as PrismaThemePreference } from '@prisma/client';
import type { UserSettingsDto } from '@wysp/shared';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../prisma/prisma.service';
import type { SessionUser } from '../auth/auth.types';
import type { ApiUserDto } from '../auth/dto/auth.dto';
import type { UpdateProfileDto, UpdateSettingsDto } from './dto/user.dto';

function toSettingsDto(s: {
  theme: PrismaThemePreference;
  dueReminders: boolean;
  groupAssignments: boolean;
  reduceMotion: boolean;
  alwaysShowFocus: boolean;
  keyboardShortcuts: boolean;
  timeZone: string;
  updatedAt: Date;
}): UserSettingsDto {
  return {
    theme: s.theme.toLowerCase() as 'light' | 'dark' | 'system',
    dueReminders: s.dueReminders,
    groupAssignments: s.groupAssignments,
    reduceMotion: s.reduceMotion,
    alwaysShowFocus: s.alwaysShowFocus,
    keyboardShortcuts: s.keyboardShortcuts,
    timeZone: s.timeZone,
    updatedAt: s.updatedAt.toISOString(),
  };
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async me(user: SessionUser): Promise<ApiUserDto> {
    const ws = await this.prisma.group.findUnique({
      where: { personalOwnerId: user.id },
      select: { id: true },
    });
    if (!ws) throw ApiException.notFound('Personal workspace missing.');
    return { id: user.id, email: user.email, name: user.name, personalWorkspaceId: ws.id };
  }

  async updateProfile(user: SessionUser, dto: UpdateProfileDto): Promise<ApiUserDto> {
    const ws = await this.prisma.group.findUnique({
      where: { personalOwnerId: user.id },
      select: { id: true },
    });
    if (!ws) throw ApiException.notFound('Personal workspace missing.');

    const nextEmail = dto.email ? dto.email.trim().toLowerCase() : undefined;
    if (nextEmail && nextEmail !== user.email.toLowerCase()) {
      const existing = await this.prisma.user.findUnique({
        where: { email: nextEmail },
        select: { id: true },
      });
      if (existing && existing.id !== user.id) {
        throw ApiException.conflict(
          'This email is already in use by another account.',
          'EMAIL_TAKEN',
        );
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(nextEmail ? { email: nextEmail } : {}),
      },
      select: { id: true, email: true, name: true },
    });

    return {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      personalWorkspaceId: ws.id,
    };
  }

  async getSettings(userId: string): Promise<UserSettingsDto> {
    let settings = await this.prisma.userSettings.findUnique({
      where: { userId },
    });

    if (!settings) {
      settings = await this.prisma.userSettings.create({
        data: {
          userId,
          theme: PrismaThemePreference.DARK,
          dueReminders: true,
          groupAssignments: true,
          reduceMotion: false,
          alwaysShowFocus: true,
          keyboardShortcuts: true,
          timeZone: 'UTC',
        },
      });
    }

    return toSettingsDto(settings);
  }

  async updateSettings(userId: string, dto: UpdateSettingsDto): Promise<UserSettingsDto> {
    const theme = dto.theme ? (dto.theme.toUpperCase() as PrismaThemePreference) : undefined;

    const settings = await this.prisma.userSettings.upsert({
      where: { userId },
      create: {
        userId,
        theme: theme ?? PrismaThemePreference.DARK,
        dueReminders: dto.dueReminders ?? true,
        groupAssignments: dto.groupAssignments ?? true,
        reduceMotion: dto.reduceMotion ?? false,
        alwaysShowFocus: dto.alwaysShowFocus ?? true,
        keyboardShortcuts: dto.keyboardShortcuts ?? true,
        timeZone: dto.timeZone ?? 'UTC',
      },
      update: {
        ...(theme ? { theme } : {}),
        ...(dto.dueReminders !== undefined ? { dueReminders: dto.dueReminders } : {}),
        ...(dto.groupAssignments !== undefined ? { groupAssignments: dto.groupAssignments } : {}),
        ...(dto.reduceMotion !== undefined ? { reduceMotion: dto.reduceMotion } : {}),
        ...(dto.alwaysShowFocus !== undefined ? { alwaysShowFocus: dto.alwaysShowFocus } : {}),
        ...(dto.keyboardShortcuts !== undefined
          ? { keyboardShortcuts: dto.keyboardShortcuts }
          : {}),
        ...(dto.timeZone !== undefined ? { timeZone: dto.timeZone } : {}),
      },
    });

    return toSettingsDto(settings);
  }
}
