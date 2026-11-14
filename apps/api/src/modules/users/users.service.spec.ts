import { ThemePreference } from '@prisma/client';
import { ApiException } from '../../common/api-exception';
import type { PrismaService } from '../../prisma/prisma.service';
import type { SessionUser } from '../auth/auth.types';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    group: { findUnique: jest.Mock };
    user: { findUnique: jest.Mock; update: jest.Mock };
    userSettings: { findUnique: jest.Mock; create: jest.Mock; upsert: jest.Mock };
  };

  const mockUser: SessionUser = {
    id: 'user-123',
    email: 'jamie@wyspmail.com',
    name: 'Jamie Lee',
  };

  beforeEach(() => {
    prisma = {
      group: {
        findUnique: jest.fn(),
      },
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      userSettings: {
        findUnique: jest.fn(),
        create: jest.fn(),
        upsert: jest.fn(),
      },
    };
    service = new UsersService(prisma as unknown as PrismaService);
  });

  describe('me', () => {
    it('returns the user with personal workspace id', async () => {
      prisma.group.findUnique.mockResolvedValue({ id: 'ws-456' });

      const res = await service.me(mockUser);
      expect(res).toEqual({
        id: 'user-123',
        email: 'jamie@wyspmail.com',
        name: 'Jamie Lee',
        personalWorkspaceId: 'ws-456',
      });
      expect(prisma.group.findUnique).toHaveBeenCalledWith({
        where: { personalOwnerId: 'user-123' },
        select: { id: true },
      });
    });

    it('throws notFound if personal workspace is missing', async () => {
      prisma.group.findUnique.mockResolvedValue(null);
      await expect(service.me(mockUser)).rejects.toThrow(ApiException);
    });
  });

  describe('updateProfile', () => {
    it('updates name and email successfully', async () => {
      prisma.group.findUnique.mockResolvedValue({ id: 'ws-456' });
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.update.mockResolvedValue({
        id: 'user-123',
        name: 'Jamie Updated',
        email: 'newemail@wyspmail.com',
      });

      const res = await service.updateProfile(mockUser, {
        name: 'Jamie Updated',
        email: 'newemail@wyspmail.com',
      });

      expect(res.name).toBe('Jamie Updated');
      expect(res.email).toBe('newemail@wyspmail.com');
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        data: { name: 'Jamie Updated', email: 'newemail@wyspmail.com' },
        select: { id: true, email: true, name: true },
      });
    });

    it('throws conflict if email is already taken by someone else', async () => {
      prisma.group.findUnique.mockResolvedValue({ id: 'ws-456' });
      prisma.user.findUnique.mockResolvedValue({ id: 'other-user' });

      await expect(
        service.updateProfile(mockUser, { email: 'taken@wyspmail.com' }),
      ).rejects.toThrow(ApiException);
    });

    it('allows keeping the same email without conflict', async () => {
      prisma.group.findUnique.mockResolvedValue({ id: 'ws-456' });
      prisma.user.update.mockResolvedValue({
        id: 'user-123',
        name: 'Jamie Lee',
        email: 'jamie@wyspmail.com',
      });

      const res = await service.updateProfile(mockUser, {
        email: 'jamie@wyspmail.com',
      });

      expect(res.email).toBe('jamie@wyspmail.com');
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('settings', () => {
    it('creates default settings if not yet present', async () => {
      prisma.userSettings.findUnique.mockResolvedValue(null);
      prisma.userSettings.create.mockResolvedValue({
        userId: 'user-123',
        theme: ThemePreference.DARK,
        dueReminders: true,
        groupAssignments: true,
        reduceMotion: false,
        alwaysShowFocus: true,
        keyboardShortcuts: true,
        timeZone: 'UTC',
        updatedAt: new Date('2026-10-23T12:00:00Z'),
      });

      const res = await service.getSettings('user-123');
      expect(res.theme).toBe('dark');
      expect(res.dueReminders).toBe(true);
      expect(prisma.userSettings.create).toHaveBeenCalled();
    });

    it('updates settings and converts theme to lowercase', async () => {
      prisma.userSettings.upsert.mockResolvedValue({
        userId: 'user-123',
        theme: ThemePreference.LIGHT,
        dueReminders: false,
        groupAssignments: true,
        reduceMotion: true,
        alwaysShowFocus: true,
        keyboardShortcuts: true,
        timeZone: 'Europe/Paris',
        updatedAt: new Date('2026-10-23T14:00:00Z'),
      });

      const res = await service.updateSettings('user-123', {
        theme: 'light',
        dueReminders: false,
        reduceMotion: true,
        timeZone: 'Europe/Paris',
      });

      expect(res.theme).toBe('light');
      expect(res.dueReminders).toBe(false);
      expect(res.reduceMotion).toBe(true);
      expect(prisma.userSettings.upsert).toHaveBeenCalledWith({
        where: { userId: 'user-123' },
        create: expect.objectContaining({
          theme: ThemePreference.LIGHT,
          dueReminders: false,
          reduceMotion: true,
          timeZone: 'Europe/Paris',
        }),
        update: expect.objectContaining({
          theme: ThemePreference.LIGHT,
          dueReminders: false,
          reduceMotion: true,
          timeZone: 'Europe/Paris',
        }),
      });
    });
  });
});
