import { ApiException } from '../../common/api-exception';
import type { PrismaService } from '../../prisma/prisma.service';
import type { AccessService } from '../authorization/access.service';
import type { SessionUser } from '../auth/auth.types';
import { TasksService } from './tasks.service';

describe('TasksService', () => {
  let service: TasksService;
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

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn(async (cbOrArray) => {
        if (typeof cbOrArray === 'function') {
          return cbOrArray(prisma);
        }
        return Promise.all(cbOrArray);
      }),
      task: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        findFirst: jest.fn(),
        findFirstOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      tag: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
      taskTag: {
        deleteMany: jest.fn(),
        createMany: jest.fn(),
      },
      subtask: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        aggregate: jest.fn(),
      },
      project: {
        findUnique: jest.fn(),
      },
      groupMember: {
        findUnique: jest.fn(),
      },
      userSettings: {
        findUnique: jest.fn().mockResolvedValue({ timeZone: 'UTC' }),
      },
    };

    access = {
      require: jest.fn().mockResolvedValue(mockAdminMembership),
      personalWorkspaceId: jest.fn().mockResolvedValue('group-1'),
      membership: jest.fn().mockResolvedValue(mockAdminMembership),
    };

    service = new TasksService(
      prisma as unknown as PrismaService,
      access as unknown as AccessService,
    );
  });

  describe('create date validations', () => {
    it('rejects startTime without startDate', async () => {
      await expect(
        service.create(mockUser, {
          title: 'My Task',
          startTime: '10:00',
        }),
      ).rejects.toThrow(ApiException);
    });

    it('rejects dueTime without dueDate', async () => {
      await expect(
        service.create(mockUser, {
          title: 'My Task',
          dueTime: '18:00',
        }),
      ).rejects.toThrow(ApiException);
    });

    it('rejects startDate without dueDate', async () => {
      await expect(
        service.create(mockUser, {
          title: 'My Task',
          startDate: '2026-11-20',
        }),
      ).rejects.toThrow(ApiException);
    });

    it('rejects dueDate earlier than startDate', async () => {
      await expect(
        service.create(mockUser, {
          title: 'My Task',
          startDate: '2026-11-25',
          dueDate: '2026-11-20',
        }),
      ).rejects.toThrow(ApiException);
    });

    it('rejects dueTime earlier than startTime when on the same day', async () => {
      await expect(
        service.create(mockUser, {
          title: 'My Task',
          startDate: '2026-11-20',
          dueDate: '2026-11-20',
          startTime: '14:00',
          dueTime: '10:00',
        }),
      ).rejects.toThrow(ApiException);
    });
  });

  describe('create task execution', () => {
    it('uses the user timezone when assigning the default status at a date boundary', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-10-23T21:00:00.000Z'));
      prisma.userSettings.findUnique.mockResolvedValue({ timeZone: 'Asia/Tehran' });
      prisma.task.findMany.mockResolvedValue([]);
      prisma.task.create.mockResolvedValue({});
      prisma.task.findFirstOrThrow.mockResolvedValue({
        id: 'task-timezone-boundary',
        groupId: 'group-1',
        creatorId: 'user-1',
        projectId: null,
        project: null,
        assigneeId: null,
        assignee: null,
        title: 'Timezone boundary task',
        description: null,
        status: 'IN_PROGRESS',
        priority: 'MEDIUM',
        category: null,
        startDate: new Date('2026-10-24T00:00:00.000Z'),
        startTime: null,
        dueDate: new Date('2026-10-24T00:00:00.000Z'),
        dueTime: null,
        tags: [],
        subtasks: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        completedAt: null,
        deletedAt: null,
      });

      try {
        await service.create(mockUser, {
          title: 'Timezone boundary task',
          startDate: '2026-10-24',
          dueDate: '2026-10-24',
        });

        expect(prisma.task.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ status: 'IN_PROGRESS' }),
          }),
        );
      } finally {
        jest.useRealTimers();
      }
    });

    it('creates a task with custom title and default status TODO', async () => {
      prisma.task.findMany.mockResolvedValue([]);
      const mockCreated = {
        id: 'task-100',
        groupId: 'group-1',
        creatorId: 'user-1',
        projectId: null,
        project: null,
        assigneeId: null,
        assignee: null,
        title: 'New Design Concept',
        description: null,
        status: 'TODO',
        priority: 'MEDIUM',
        category: null,
        startDate: null,
        startTime: null,
        dueDate: null,
        dueTime: null,
        tags: [],
        subtasks: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        completedAt: null,
        deletedAt: null,
      };
      prisma.task.create.mockResolvedValue(mockCreated);
      prisma.task.findFirstOrThrow.mockResolvedValue(mockCreated);

      const res = await service.create(mockUser, {
        title: 'New Design Concept',
        priority: 'MEDIUM',
      });

      expect(prisma.task.create).toHaveBeenCalled();
      expect(res.title).toBe('New Design Concept');
      expect(res.status).toBe('TODO');
    });

    it('generates title with number suffix when title already exists', async () => {
      prisma.task.findMany.mockResolvedValue([{ id: 't-1', title: 'Buy groceries' }]);
      const mockCreated = {
        id: 'task-101',
        groupId: 'group-1',
        creatorId: 'user-1',
        projectId: null,
        project: null,
        assigneeId: null,
        assignee: null,
        title: '(1) Buy groceries',
        description: null,
        status: 'TODO',
        priority: 'LOW',
        category: null,
        startDate: null,
        startTime: null,
        dueDate: null,
        dueTime: null,
        tags: [],
        subtasks: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        completedAt: null,
        deletedAt: null,
      };
      prisma.task.create.mockResolvedValue(mockCreated);
      prisma.task.findFirstOrThrow.mockResolvedValue(mockCreated);

      const res = await service.create(mockUser, {
        title: 'Buy groceries',
      });

      expect(res.title).toBe('(1) Buy groceries');
    });
  });

  describe('remove and undelete', () => {
    it('soft deletes an active task by setting deletedAt', async () => {
      const mockTask = {
        id: 'task-100',
        groupId: 'group-1',
        creatorId: 'user-1',
        assigneeId: null,
        deletedAt: null,
      };
      prisma.task.findFirst.mockResolvedValue(mockTask);
      prisma.task.update.mockResolvedValue({ ...mockTask, deletedAt: new Date() });

      await service.remove(mockUser, 'task-100');
      expect(prisma.task.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'task-100' },
          data: expect.objectContaining({ deletedAt: expect.any(Date) }),
        }),
      );
    });

    it('restores a recently deleted task', async () => {
      const deletedAt = new Date(Date.now() - 86_400_000);
      const updatedAt = new Date(Date.now() - 86_400_000);
      prisma.task.findFirst.mockResolvedValue({
        id: 'task-recent',
        groupId: 'group-1',
        deletedAt,
        updatedAt,
      });
      const restoredAt = new Date();
      prisma.task.findFirstOrThrow.mockResolvedValue({
        id: 'task-recent',
        groupId: 'group-1',
        creatorId: 'user-1',
        projectId: null,
        project: null,
        assigneeId: null,
        assignee: null,
        title: 'Restored task',
        description: null,
        status: 'TODO',
        priority: 'MEDIUM',
        category: null,
        startDate: null,
        startTime: null,
        dueDate: null,
        dueTime: null,
        completedAt: null,
        deletedAt: null,
        createdAt: restoredAt,
        updatedAt: restoredAt,
        tags: [],
        subtasks: [],
      });

      await service.undelete(mockUser, 'task-recent');

      expect(prisma.task.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'task-recent' },
          data: expect.objectContaining({ deletedAt: null, updatedAt: expect.any(Date) }),
        }),
      );
    });

    it('rejects restoring a task deleted more than seven days ago', async () => {
      const old = new Date(Date.now() - 8 * 86_400_000);
      prisma.task.findFirst.mockResolvedValue({
        id: 'task-old',
        groupId: 'group-1',
        deletedAt: old,
        updatedAt: old,
      });

      await expect(service.undelete(mockUser, 'task-old')).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
      expect(prisma.task.update).not.toHaveBeenCalled();
    });

    it('returns not found when restoring an unknown task', async () => {
      prisma.task.findFirst.mockResolvedValue(null);
      await expect(service.undelete(mockUser, 'missing')).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
    });

    it('enforces add-task title validation and duplicate resolution in edit mode', async () => {
      const editedTask = {
        id: 'task-edit',
        groupId: 'group-1',
        assigneeId: null,
        title: 'Original Title',
        status: 'TODO',
        completedAt: null,
        startDate: null,
        startTime: null,
        dueDate: null,
        dueTime: null,
        deletedAt: null,
        updatedAt: new Date('2026-11-25T12:00:00.000Z'),
      };
      prisma.task.findFirst.mockResolvedValue(editedTask);

      await expect(service.update(mockUser, 'task-edit', { title: '   ' })).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
      });
      await expect(service.update(mockUser, 'task-edit', { title: '---' })).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
      });

      prisma.task.findMany.mockResolvedValue([
        { id: 'task-other', title: 'Buy groceries' },
        { id: 'task-edit', title: 'Original Title' },
      ]);
      const updatedDto = {
        id: 'task-edit',
        groupId: 'group-1',
        creatorId: 'user-1',
        projectId: null,
        project: null,
        assigneeId: null,
        assignee: null,
        title: 'Buy groceries (1)',
        description: null,
        status: 'TODO',
        priority: 'MEDIUM',
        category: null,
        startDate: null,
        startTime: null,
        dueDate: null,
        dueTime: null,
        tags: [],
        subtasks: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        completedAt: null,
        deletedAt: null,
      };
      prisma.task.update.mockResolvedValue(updatedDto);
      prisma.task.findFirstOrThrow.mockResolvedValue(updatedDto);

      await service.update(mockUser, 'task-edit', { title: 'Buy groceries' });
      expect(prisma.task.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'task-edit' },
          data: expect.objectContaining({ title: 'Buy groceries (1)' }),
        }),
      );
    });

    it('rejects reading, updating, completing, or deleting a deleted task with TASK_DELETED', async () => {
      const deletedTask = {
        id: 'task-del',
        groupId: 'group-1',
        assigneeId: null,
        status: 'TODO',
        completedAt: null,
        startDate: null,
        startTime: null,
        dueDate: null,
        dueTime: null,
        deletedAt: new Date('2026-11-24T10:00:00.000Z'),
        updatedAt: new Date('2026-11-24T10:00:00.000Z'),
      };
      prisma.task.findFirst.mockResolvedValue(deletedTask);

      await expect(service.get(mockUser, 'task-del')).rejects.toMatchObject({
        code: 'TASK_DELETED',
      });
      await expect(
        service.update(mockUser, 'task-del', { title: 'Updated' }),
      ).rejects.toMatchObject({
        code: 'TASK_DELETED',
      });
      await expect(service.complete(mockUser, 'task-del')).rejects.toMatchObject({
        code: 'TASK_DELETED',
      });
      await expect(service.remove(mockUser, 'task-del')).rejects.toMatchObject({
        code: 'TASK_DELETED',
      });
    });

    it('rejects actions on a previous version of an edited task with STALE_TASK', async () => {
      const editedTask = {
        id: 'task-v2',
        groupId: 'group-1',
        assigneeId: null,
        status: 'TODO',
        completedAt: null,
        startDate: null,
        startTime: null,
        dueDate: null,
        dueTime: null,
        deletedAt: null,
        updatedAt: new Date('2026-11-25T12:00:00.000Z'),
      };
      prisma.task.findFirst.mockResolvedValue(editedTask);
      const oldVersion = '2026-11-25T11:00:00.000Z';

      await expect(service.get(mockUser, 'task-v2', oldVersion)).rejects.toMatchObject({
        code: 'STALE_TASK',
      });
      await expect(
        service.update(mockUser, 'task-v2', { title: 'Stale edit', expectedUpdatedAt: oldVersion }),
      ).rejects.toMatchObject({ code: 'STALE_TASK' });
      await expect(service.complete(mockUser, 'task-v2', oldVersion)).rejects.toMatchObject({
        code: 'STALE_TASK',
      });
      await expect(service.remove(mockUser, 'task-v2', oldVersion)).rejects.toMatchObject({
        code: 'STALE_TASK',
      });
      await expect(
        service.addSubtask(mockUser, 'task-v2', { title: 'Step', expectedUpdatedAt: oldVersion }),
      ).rejects.toMatchObject({ code: 'STALE_TASK' });
    });
  });
});
