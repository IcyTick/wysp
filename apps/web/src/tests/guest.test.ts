import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';

// Mock localStorage for Node test runner
const memoryStore = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => memoryStore.get(k) ?? null,
  setItem: (k: string, v: string) => memoryStore.set(k, v),
  removeItem: (k: string) => memoryStore.delete(k),
  clear: () => memoryStore.clear(),
  length: 0,
  key: () => null,
};

import {
  isGuestMode,
  setGuestMode,
  getGuestUser,
  updateGuestUser,
  getGuestSettings,
  updateGuestSettings,
  initGuestData,
  listGuestTasks,
  getGuestTask,
  createGuestTask,
  updateGuestTask,
  completeGuestTask,
  restoreGuestTask,
  removeGuestTask,
  undeleteGuestTask,
  addGuestSubtask,
  updateGuestSubtask,
  removeGuestSubtask,
  listGuestProjects,
  getGuestProjectCounts,
  getGuestProject,
  createGuestProject,
  updateGuestProject,
  removeGuestProject,
  listGuestTags,
  listGuestGroups,
  getGuestGroup,
  createGuestGroup,
  isGuestHandledPath,
  handleGuestRequest,
} from '../features/auth/lib/guest-storage.ts';

describe('guest mode & local device storage', () => {
  beforeEach(() => {
    memoryStore.clear();
  });

  it('toggles guest mode state properly', () => {
    assert.strictEqual(isGuestMode(), false);
    setGuestMode(true);
    assert.strictEqual(isGuestMode(), true);
    setGuestMode(false);
    assert.strictEqual(isGuestMode(), false);
  });

  it('returns valid guest user identity', () => {
    const user = getGuestUser();
    assert.strictEqual(user.id, 'guest-user');
    assert.strictEqual(user.email, '');
    assert.strictEqual(user.personalWorkspaceId, 'guest-workspace');
    assert.strictEqual(user.name, 'Guest');

    // Switches to 'مهمان' when ui language is Persian
    memoryStore.set('wysp-ui', JSON.stringify({ state: { language: 'fa' } }));
    assert.strictEqual(getGuestUser().name, 'مهمان');

    // Switches back to 'Guest' when ui language is English
    memoryStore.set('wysp-ui', JSON.stringify({ state: { language: 'en' } }));
    assert.strictEqual(getGuestUser().name, 'Guest');

    updateGuestUser({ name: 'Explorer' });
    assert.strictEqual(getGuestUser().name, 'Explorer');
  });

  it('manages guest settings locally', () => {
    const settings = getGuestSettings();
    assert.ok(settings.timeZone);
    assert.strictEqual(settings.alwaysShowFocus, true);

    const updated = updateGuestSettings({ reduceMotion: true, theme: 'light' });
    assert.strictEqual(updated.reduceMotion, true);
    assert.strictEqual(updated.theme, 'light');
    assert.strictEqual(getGuestSettings().reduceMotion, true);
  });

  it('initializes default starter tasks for today, upcoming, and completed', () => {
    const data = initGuestData();
    assert.ok(data.tasks.length >= 3);

    const taskList = listGuestTasks({});
    assert.strictEqual(taskList.total, data.tasks.length);
  });

  it('creates, reads, updates, and completes guest tasks', () => {
    initGuestData();
    const created = createGuestTask({
      title: 'Review local guest storage',
      description: 'Ensure offline storage functions properly.',
      priority: 'HIGH',
      dueDate: '2026-11-20',
      tags: ['offline', 'testing'],
      subtasks: ['Write unit tests', 'Verify builds'],
    });

    assert.ok(created.id.startsWith('gt-'));
    assert.strictEqual(created.title, 'Review local guest storage');
    assert.strictEqual(created.status, 'TODO');
    assert.strictEqual(created.subtasks.length, 2);
    assert.strictEqual(created.tags.length, 2);

    // Retrieve single task
    const fetched = getGuestTask(created.id);
    assert.strictEqual(fetched.id, created.id);

    // Update task
    const updated = updateGuestTask(created.id, { title: 'Review local guest storage (updated)' });
    assert.strictEqual(updated.title, 'Review local guest storage (updated)');

    // Complete task
    const completed = completeGuestTask(created.id);
    assert.strictEqual(completed.status, 'DONE');
    assert.ok(completed.completedAt);

    // Restore task
    const restored = restoreGuestTask(created.id);
    assert.strictEqual(restored.status, 'TODO');
    assert.strictEqual(restored.completedAt, null);

    // Delete task, verify it is hidden, then restore it through Undo.
    removeGuestTask(created.id);
    assert.throws(
      () => getGuestTask(created.id),
      (err: any) => err.status === 404 && err.code === 'TASK_DELETED',
    );
    assert.throws(
      () => updateGuestTask(created.id, { title: 'Should fail' }),
      (err: any) => err.status === 404 && err.code === 'TASK_DELETED',
    );
    assert.throws(
      () => completeGuestTask(created.id),
      (err: any) => err.status === 404 && err.code === 'TASK_DELETED',
    );
    assert.throws(
      () => removeGuestTask(created.id),
      (err: any) => err.status === 404 && err.code === 'TASK_DELETED',
    );
    const undeleted = undeleteGuestTask(created.id);
    assert.strictEqual(undeleted.id, created.id);
    assert.strictEqual(getGuestTask(created.id).title, updated.title);
    assert.ok(listGuestTasks({}).items.some((task) => task.id === created.id));
    assert.throws(
      () => undeleteGuestTask('missing-task'),
      (err: any) => err.status === 404 && err.code === 'NOT_FOUND',
    );

    // Reject actions on previous version of an edited task
    const another = createGuestTask({ title: 'Editable task' });
    const v1 = getGuestTask(another.id);
    const v2 = updateGuestTask(another.id, {
      title: 'Version 2',
      expectedUpdatedAt: v1.updatedAt,
    });
    assert.notStrictEqual(v2.updatedAt, v1.updatedAt);
    assert.throws(
      () => getGuestTask(another.id, v1.updatedAt),
      (err: any) => err.status === 409 && err.code === 'STALE_TASK',
    );
    assert.throws(
      () =>
        updateGuestTask(another.id, {
          title: 'Stale edit',
          expectedUpdatedAt: v1.updatedAt,
        }),
      (err: any) => err.status === 409 && err.code === 'STALE_TASK',
    );
    assert.throws(
      () => completeGuestTask(another.id, v1.updatedAt),
      (err: any) => err.status === 409 && err.code === 'STALE_TASK',
    );
    assert.throws(
      () => removeGuestTask(another.id, v1.updatedAt),
      (err: any) => err.status === 409 && err.code === 'STALE_TASK',
    );

    // Enforces add-task title validation and duplicate resolution in edit mode too
    assert.throws(
      () => createGuestTask({ title: '---' }),
      (err: any) => err.status === 400 && err.code === 'VALIDATION_FAILED',
    );
    assert.throws(
      () => updateGuestTask(another.id, { title: '   ' }),
      (err: any) => err.status === 400 && err.code === 'VALIDATION_FAILED',
    );
    assert.throws(
      () => updateGuestTask(another.id, { title: '!!!' }),
      (err: any) => err.status === 400 && err.code === 'VALIDATION_FAILED',
    );
    const first = createGuestTask({ title: 'Weekly Sync' });
    const second = createGuestTask({ title: 'Other Task' });
    const renamed = updateGuestTask(second.id, { title: 'Weekly Sync' });
    assert.strictEqual(renamed.title, 'Weekly Sync (1)');
    const sameTitleUpdated = updateGuestTask(first.id, {
      title: 'Weekly Sync',
      description: 'Updated description only',
    });
    assert.strictEqual(sameTitleUpdated.title, 'Weekly Sync');
  });

  it('manages subtasks on guest tasks', () => {
    initGuestData();
    const task = createGuestTask({
      title: 'Task with subtasks',
    });

    // Add subtask
    const withSub = addGuestSubtask(task.id, 'First step');
    assert.strictEqual(withSub.subtasks.length, 1);
    assert.strictEqual(withSub.subtasks[0]!.title, 'First step');
    assert.strictEqual(withSub.subtasks[0]!.done, false);

    const subId = withSub.subtasks[0]!.id;

    // Toggle subtask done
    const updatedSub = updateGuestSubtask(task.id, subId, { done: true });
    assert.strictEqual(updatedSub.subtasks[0]!.done, true);

    // Remove subtask
    const withoutSub = removeGuestSubtask(task.id, subId);
    assert.strictEqual(withoutSub.subtasks.length, 0);
  });

  it('manages projects and associates them with tasks', () => {
    initGuestData();
    const project = createGuestProject({
      name: 'Launch Project',
      description: 'Local workspace project',
      color: 'CYAN',
    });

    assert.ok(project.id.startsWith('gproj-'));
    assert.strictEqual(project.name, 'Launch Project');

    // Create task in this project
    const task = createGuestTask({
      title: 'Project specific task',
      projectId: project.id,
    });
    assert.strictEqual(task.projectId, project.id);
    assert.strictEqual(task.project?.name, 'Launch Project');

    // Counts
    const counts = getGuestProjectCounts();
    assert.ok(counts.active >= 1);

    // List projects with preview
    const projectList = listGuestProjects({ preview: true });
    assert.ok(projectList.length >= 1);
    assert.ok(projectList.some((p) => p.id === project.id));

    // Project detail
    const detail = getGuestProject(project.id);
    assert.strictEqual(detail.taskCount, 1);
    assert.strictEqual(detail.doneCount, 0);

    // Update project
    const updatedProj = updateGuestProject(project.id, { name: 'Launch Project V2' });
    assert.strictEqual(updatedProj.name, 'Launch Project V2');
    assert.strictEqual(getGuestTask(task.id).project?.name, 'Launch Project V2');

    // Remove project moves tasks to inbox
    const res = removeGuestProject(project.id);
    assert.strictEqual(res.movedToInbox, 1);
    assert.strictEqual(getGuestTask(task.id).projectId, null);
  });

  it('lists aggregated tags from tasks', () => {
    initGuestData();
    createGuestTask({
      title: 'Tagged task',
      tags: ['alpha', 'beta'],
    });

    const tags = listGuestTags();
    const slugs = tags.map((t) => t.slug);
    assert.ok(slugs.includes('alpha'));
    assert.ok(slugs.includes('beta'));
  });

  it('limits group access in guest mode', () => {
    assert.strictEqual(listGuestGroups().length, 0);

    assert.throws(
      () => createGuestGroup({ name: 'Product Team' }),
      (err: any) => err.status === 403 && err.code === 'FORBIDDEN',
    );

    assert.throws(
      () => getGuestGroup('some-id'),
      (err: any) => err.status === 403 && err.code === 'FORBIDDEN',
    );
  });

  it('dispatches handled paths via handleGuestRequest', async () => {
    setGuestMode(true);
    assert.strictEqual(isGuestHandledPath('/v1/users/me'), true);
    assert.strictEqual(isGuestHandledPath('/v1/tasks?due=today'), true);
    assert.strictEqual(isGuestHandledPath('/v1/projects'), true);
    assert.strictEqual(isGuestHandledPath('/v1/auth/login'), false); // real auth bypassed

    const user = await handleGuestRequest<{ id: string }>('/v1/users/me');
    assert.strictEqual(user.id, 'guest-user');

    const tasksRes = await handleGuestRequest<{ items: unknown[] }>('/v1/tasks');
    assert.ok(Array.isArray(tasksRes.items));

    // Logout
    await handleGuestRequest('/v1/auth/logout', { method: 'POST' });
    assert.strictEqual(isGuestMode(), false);
  });
});
