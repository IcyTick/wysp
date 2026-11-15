import { ApiException } from '../../common/api-exception';
import type { PrismaService } from '../../prisma/prisma.service';
import type { AccessService } from '../authorization/access.service';
import type { SessionUser } from '../auth/auth.types';
import { GroupsService } from './groups.service';

describe('GroupsService', () => {
  let service: GroupsService;
  let prisma: any;
  let access: any;

  const mockUser: SessionUser = {
    id: 'user-1',
    email: 'user1@example.com',
    name: 'User One',
  };

  const sharedAdminMembership = {
    userId: 'user-1',
    groupId: 'group-shared-1',
    role: 'ADMIN' as const,
    isPersonal: false,
  };

  const personalMembership = {
    userId: 'user-1',
    groupId: 'group-personal-1',
    role: 'ADMIN' as const,
    isPersonal: true,
  };

  beforeEach(() => {
    prisma = {
      group: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      groupMember: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      groupInvitation: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      task: {
        groupBy: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn(),
      },
    };

    access = {
      require: jest.fn().mockResolvedValue(sharedAdminMembership),
      personalWorkspaceId: jest.fn().mockResolvedValue('group-personal-1'),
      membership: jest.fn().mockResolvedValue(sharedAdminMembership),
    };

    service = new GroupsService(
      prisma as unknown as PrismaService,
      access as unknown as AccessService,
    );
  });

  describe('create group', () => {
    it('creates a new group with the user as ADMIN', async () => {
      const mockCreated = {
        id: 'group-10',
        name: 'Design Team',
        description: 'Brand & UI designers',
        personalOwnerId: null,
        createdAt: new Date(),
        _count: { members: 1, tasks: 0 },
      };
      prisma.group.create.mockResolvedValue(mockCreated);

      const res = await service.create(mockUser, {
        name: 'Design Team',
        description: 'Brand & UI designers',
      });

      expect(prisma.group.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: 'Design Team',
            createdById: 'user-1',
            members: { create: { userId: 'user-1', role: 'ADMIN' } },
          }),
        }),
      );
      expect(res.name).toBe('Design Team');
      expect(res.role).toBe('ADMIN');
    });

    it('forbids creating a group for guest accounts', async () => {
      const guestUser = { ...mockUser, email: 'guest-12345@guest.wysp.local' };
      await expect(
        service.create(guestUser, { name: 'Guest Group' }),
      ).rejects.toThrow(ApiException);
    });
  });

  describe('personal workspace protection', () => {
    it('forbids updating a personal workspace via groups API', async () => {
      await expect(
        service.update(personalMembership, { name: 'Renamed Personal' }),
      ).rejects.toThrow(ApiException);
    });

    it('forbids deleting a personal workspace', async () => {
      await expect(service.remove(personalMembership)).rejects.toThrow(ApiException);
    });
  });

  describe('member management and last admin rule', () => {
    it('forbids demoting the last ADMIN in a shared group', async () => {
      prisma.groupMember.findUnique.mockResolvedValue({
        groupId: 'group-shared-1',
        userId: 'user-1',
        role: 'ADMIN',
      });
      // otherAdmins = 0, others = 1
      prisma.groupMember.count.mockResolvedValueOnce(0).mockResolvedValueOnce(1);

      await expect(
        service.changeRole(sharedAdminMembership, 'user-1', { role: 'MEMBER' }),
      ).rejects.toThrow(ApiException);
    });

    it('allows changing role when another admin exists', async () => {
      prisma.groupMember.findUnique.mockResolvedValue({
        groupId: 'group-shared-1',
        userId: 'user-2',
        role: 'MEMBER',
      });
      prisma.groupMember.update.mockResolvedValue({
        groupId: 'group-shared-1',
        userId: 'user-2',
        role: 'ADMIN',
      });

      await service.changeRole(sharedAdminMembership, 'user-2', { role: 'ADMIN' });
      expect(prisma.groupMember.update).toHaveBeenCalledWith({
        where: { groupId_userId: { groupId: 'group-shared-1', userId: 'user-2' } },
        data: { role: 'ADMIN' },
      });
    });
  });
});
