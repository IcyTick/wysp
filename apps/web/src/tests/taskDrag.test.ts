import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import type { TaskDto } from '@wysp/shared';
import { useTaskDragStore } from '../features/tasks/lib/taskDrag.ts';

const sampleTask1: TaskDto = {
  id: 'task-1',
  groupId: 'group-1',
  projectId: null,
  project: null,
  creatorId: 'user-1',
  assigneeId: null,
  assignee: null,
  title: 'Task One',
  description: 'First task',
  status: 'TODO',
  priority: 'MEDIUM',
  startDate: null,
  startTime: null,
  dueDate: '2026-11-20',
  dueTime: null,
  category: null,
  completedAt: null,
  createdAt: '2026-11-15T00:00:00.000Z',
  updatedAt: '2026-11-15T00:00:00.000Z',
  tags: [],
  subtasks: [],
};

const sampleTask2: TaskDto = {
  ...sampleTask1,
  id: 'task-2',
  title: 'Task Two',
};

describe('useTaskDragStore', () => {
  beforeEach(() => {
    useTaskDragStore.getState().endDrag();
  });

  it('starts drag with a single task', () => {
    assert.strictEqual(useTaskDragStore.getState().draggedTask, null);
    assert.strictEqual(useTaskDragStore.getState().batchTasks, null);

    useTaskDragStore.getState().startDrag(sampleTask1);

    const state = useTaskDragStore.getState();
    assert.strictEqual(state.draggedTask?.id, 'task-1');
    assert.strictEqual(state.batchTasks, null);
  });

  it('starts drag with batch tasks', () => {
    useTaskDragStore.getState().startDrag(sampleTask1, [sampleTask1, sampleTask2]);

    const state = useTaskDragStore.getState();
    assert.strictEqual(state.draggedTask?.id, 'task-1');
    assert.strictEqual(state.batchTasks?.length, 2);
    assert.strictEqual(state.batchTasks?.[1]?.id, 'task-2');
  });

  it('clears drag state on endDrag', () => {
    useTaskDragStore.getState().startDrag(sampleTask1, [sampleTask1]);
    assert.notStrictEqual(useTaskDragStore.getState().draggedTask, null);

    useTaskDragStore.getState().endDrag();

    assert.strictEqual(useTaskDragStore.getState().draggedTask, null);
    assert.strictEqual(useTaskDragStore.getState().batchTasks, null);
  });
});
