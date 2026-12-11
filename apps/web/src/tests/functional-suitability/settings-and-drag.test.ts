import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert';
import type { TaskDto } from '@wysp/shared';
import { useTaskDragStore } from '../../features/tasks/lib/taskDrag.ts';

const memoryStore = new Map<string, string>();
globalThis.localStorage = {
  getItem: (key: string) => memoryStore.get(key) ?? null,
  setItem: (key: string, value: string) => memoryStore.set(key, value),
  removeItem: (key: string) => memoryStore.delete(key),
  clear: () => memoryStore.clear(),
  length: 0,
  key: () => null,
};

const { useUiStore } = await import('../../stores/ui.store.ts');

const task: TaskDto = {
  id: 'task-drag',
  groupId: 'guest-workspace',
  projectId: null,
  project: null,
  creatorId: 'guest-user',
  assigneeId: null,
  assignee: null,
  title: 'Drag test task',
  description: null,
  status: 'TODO',
  priority: 'MEDIUM',
  startDate: null,
  startTime: null,
  dueDate: null,
  dueTime: null,
  category: null,
  completedAt: null,
  createdAt: '2026-12-09T00:00:00.000Z',
  updatedAt: '2026-12-09T00:00:00.000Z',
  tags: [],
  subtasks: [],
};

describe('v0.2 functional suitability: settings and task interaction', () => {
  beforeEach(() => {
    memoryStore.clear();
    useUiStore.setState({
      theme: 'dark',
      language: 'en',
      sidebarCollapsed: false,
      reduceMotion: false,
      deletionEffects: true,
    });
    useTaskDragStore.getState().endDrag();
  });

  it('changes the application language preference between English and Persian', () => {
    useUiStore.getState().setLanguage('fa');
    assert.strictEqual(useUiStore.getState().language, 'fa');
    useUiStore.getState().setLanguage('en');
    assert.strictEqual(useUiStore.getState().language, 'en');
  });

  it('starts and ends dragging a task', () => {
    useTaskDragStore.getState().startDrag(task);
    assert.strictEqual(useTaskDragStore.getState().draggedTask?.id, task.id);
    useTaskDragStore.getState().endDrag();
    assert.strictEqual(useTaskDragStore.getState().draggedTask, null);
  });
});
