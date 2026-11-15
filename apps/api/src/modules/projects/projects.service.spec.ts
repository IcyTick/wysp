import { ApiException } from '../../common/api-exception';
import type { PrismaService } from '../../prisma/prisma.service';
import type { AccessService } from '../authorization/access.service';
import type { SessionUser } from '../auth/auth.types';
import { ProjectsService } from './projects.service';

describe('ProjectsService', () => {
  let service: ProjectsService;
  let prisma: any;
  let access: any;

  const mockUser: SessionUser = {
    id: 'user-1',
    email: 'user1@example.com',
    name: 'User One',
  };

  const mockAdminMembership = {
    userId: 'user-1',
    groupId: 'group-1',
    role: 'ADMIN',
    isPersonal: false,
  };

  const mockMemberMembership = {
    userId: 'user-2',
    groupId: 'group-1',
    role: 'MEMBER',
    isPersonal: false,
  };

  beforeEach(() => {
    prisma = {
      project: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      task: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        groupBy: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    };

    access = {
      require: jest.fn().mockResolvedValue(mockAdminMembership),
      personalWorkspaceId: jest.fn().mockResolvedValue('group-1'),
      membership: jest.fn().mockResolvedValue(mockAdminMembership),
    };

    service = new ProjectsService(
      prisma as unknown as PrismaService,
      access as unknown as AccessService,
    );
  });

  describe('create project', () => {
    it('creates a project successfully for admin', async () => {
      prisma.project.findFirst.mockResolvedValue(null); // name not taken
      const mockCreated = {
        id: 'proj-1',
        groupId: 'group-1',
        name: 'Brand Refresh',
        description: 'New branding assets',
        color: 'LAVENDER',
        status: 'ACTIVE',
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: { id: 'user-1', name: 'User One' },
        _count: { tasks: 0 },
      };
      prisma.project.create.mockResolvedValue(mockCreated);

      const res = await service.create(mockUser, {
        name: 'Brand Refresh',
        description: 'New branding assets',
      });

      expect(prisma.project.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: 'Brand Refresh',
            color: 'LAVENDER',
            status: 'ACTIVE',
          }),
        }),
      );
      expect(res.name).toBe('Brand Refresh');
    });

    it('rejects duplicate project name in the same workspace', async () => {
      prisma.project.findFirst.mockResolvedValue({ id: 'existing-proj' }); // name taken

      await expect(
        service.create(mockUser, {
          name: 'Existing Project',
        }),
      ).rejects.toThrow(ApiException);
    });

    it('forbids standard members from creating projects', async () => {
      access.require.mockResolvedValue(mockMemberMembership);

      await expect(
        service.create(mockUser, {
          name: 'Member Project',
        }),
      ).rejects.toThrow(ApiException);
    });
  });

  describe('project counts', () => {
    it('returns active and archived counts', async () => {
      prisma.project.count.mockResolvedValueOnce(5).mockResolvedValueOnce(2);

      const res = await service.counts(mockUser, 'group-1');
      expect(res).toEqual({ active: 5, archived: 2 });
    });
  });

  describe('update project', () => {
    it('updates project fields when name is free', async () => {
      const existing = {
        id: 'proj-1',
        groupId: 'group-1',
        name: 'Old Name',
        description: null,
        color: 'LAVENDER',
        status: 'ACTIVE',
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: { id: 'user-1', name: 'User One' },
        _count: { tasks: 0 },
      };
      prisma.project.findUnique.mockResolvedValue(existing);
      prisma.project.findFirst.mockResolvedValue(null); // new name is free
      prisma.project.update.mockResolvedValue({
        ...existing,
        name: 'New Name',
        color: 'EMERALD',
      });

      const res = await service.update(mockUser, 'proj-1', {
        name: 'New Name',
        color: 'EMERALD',
      });

      expect(res.name).toBe('New Name');
      expect(res.color).toBe('EMERALD');
    });
  });
});
