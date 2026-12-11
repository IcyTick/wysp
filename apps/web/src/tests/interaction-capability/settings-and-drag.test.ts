import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import type { TaskDto } from '@wysp/shared';
import {
  TASK_DRAG_EVENTS,
  emitTaskDragCancel,
  emitTaskDragDrop,
  emitTaskDragMove,
  useTaskDragStore,
} from '../../features/tasks/lib/taskDrag.ts';

const memoryStore = new Map<string, string>();

const localStorageMock = {
  getItem: (key: string) => memoryStore.get(key) ?? null,
  setItem: (key: string, value: string) =>
    memoryStore.set(key, value),
  removeItem: (key: string) => {
    memoryStore.delete(key);
  },
  clear: () => memoryStore.clear(),
  get length() {
    return memoryStore.size;
  },
  key: (index: number) => [...memoryStore.keys()][index] ?? null,
};

Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  writable: true,
  value: localStorageMock,
});
Object.defineProperty(globalThis, 'window', {
  configurable: true,
  writable: true,
  value: globalThis,
});

const { useUiStore } = await import(
  '../../stores/ui.store.ts'
);

const task: TaskDto = {
  id: 'task-drag', groupId: 'guest-workspace', projectId: null, project: null,
  creatorId: 'guest-user', assigneeId: null, assignee: null,
  title: 'Drag test task', description: null, status: 'TODO', priority: 'MEDIUM',
  startDate: null, startTime: null, dueDate: null, dueTime: null, category: null,
  completedAt: null, createdAt: '2026-12-09T00:00:00.000Z',
  updatedAt: '2026-12-09T00:00:00.000Z', tags: [], subtasks: [],
};

describe('v0.2 / قابلیت تعامل / تنظیم زبان و کشیدن وظیفه', () => {
  beforeEach(() => {
    memoryStore.clear();
    useUiStore.setState({
      theme: 'dark', language: 'en', sidebarCollapsed: false,
      reduceMotion: false, deletionEffects: true,
    });
    useTaskDragStore.getState().endDrag();
  });

  it('TC-INT-01 | انتخاب فارسی و انگلیسی از وضعیت تنظیمات عبور می‌کند', () => {
    useUiStore.getState().setLanguage('fa');
    assert.equal(useUiStore.getState().language, 'fa');
    useUiStore.getState().setLanguage('en');
    assert.equal(useUiStore.getState().language, 'en');
  });

  it('TC-INT-02 | تنظیم زبان در localStorage ذخیره می‌شود', () => {
    useUiStore.getState().setLanguage('fa');
    const raw = memoryStore.get('wysp-ui');
    assert.ok(raw, 'Zustand did not persist the UI state');
    const persisted = JSON.parse(raw);
    assert.equal(persisted.state.language, 'fa');
  });

  it('TC-INT-03 | صفحه تنظیمات انتخاب زبان را به مقدار و تابع تغییر زبان متصل می‌کند', async () => {
    const source = await readFile(new URL('../../features/settings/pages/SettingsPage.tsx', import.meta.url), 'utf8');
    assert.match(source, /value={language}/);
    assert.match(source, /onChange={setLanguage}/);
    assert.match(source, /value: 'en'/);
    assert.match(source, /value: 'fa'/);
  });

  it('TC-INT-04 | شروع کشیدن، وظیفه فعال را در وضعیت drag ثبت می‌کند', () => {
    useTaskDragStore.getState().startDrag(task);
    assert.equal(useTaskDragStore.getState().draggedTask?.id, task.id);
    assert.equal(useTaskDragStore.getState().isDropping, false);
  });

  it('TC-INT-05 | وضعیت رهاسازی و پایان کشیدن پاک‌سازی می‌شود', () => {
    useTaskDragStore.getState().startDrag(task);
    useTaskDragStore.getState().setDropping(true);
    assert.equal(useTaskDragStore.getState().isDropping, true);
    useTaskDragStore.getState().endDrag();
    assert.equal(useTaskDragStore.getState().draggedTask, null);
    assert.equal(useTaskDragStore.getState().batchTasks, null);
    assert.equal(useTaskDragStore.getState().isDropping, false);
  });

  it('TC-INT-07 | ردیف وظیفه برای drag دسکتاپ قابل کشیدن است و شناسه وظیفه را منتقل می‌کند', async () => {
    const source = await readFile(new URL('../../features/tasks/components/TaskRow.tsx', import.meta.url), 'utf8');
    assert.match(source, /draggable/);
    assert.match(source, /onDragStart=/);
    assert.match(source, /startDrag\(task\)/);
    assert.match(source, /setData\('text\/plain', task\.id\)/);
  });

  it('TC-INT-08 | ناحیه سطل زباله پس از تشخیص رهاسازی، عملیات حذف وظیفه را فراخوانی می‌کند', async () => {
    const source = await readFile(new URL('../../features/tasks/components/TaskDragTrashZone.tsx', import.meta.url), 'utf8');
    assert.match(source, /handleDropCoords/);
    assert.match(source, /if \(isNear && task\)/);
    assert.match(source, /stateRef\.current\.actions\.deleteTask\(task\)/);
    assert.match(source, /window\.addEventListener\('drop'/);
  });

  it('TC-INT-06 | رویدادهای drag لمسی با مختصات صحیح منتشر می‌شوند', () => {
    const emitted: Array<{ type: string; detail?: unknown }> = [];
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    const originalCustomEvent = Object.getOwnPropertyDescriptor(globalThis, 'CustomEvent');
    class CustomEventMock<T = unknown> extends Event {
      detail: T;
      constructor(type: string, init?: CustomEventInit<T>) {
        super(type);
        this.detail = init?.detail as T;
      }
    }
    Object.defineProperty(globalThis, 'CustomEvent', {
      configurable: true,
      writable: true,
      value: CustomEventMock,
    });
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        dispatchEvent: (event: Event) => {
          emitted.push({ type: event.type, detail: (event as CustomEvent).detail });
          return true;
        },
      },
    });

    try {
      emitTaskDragMove(120, 240);
      emitTaskDragDrop(130, 250);
      emitTaskDragCancel();
      assert.deepEqual(emitted, [
        { type: TASK_DRAG_EVENTS.MOVE, detail: { clientX: 120, clientY: 240 } },
        { type: TASK_DRAG_EVENTS.DROP, detail: { clientX: 130, clientY: 250 } },
        { type: TASK_DRAG_EVENTS.CANCEL, detail: undefined },
      ]);
    } finally {
      if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
      else Reflect.deleteProperty(globalThis, 'window');
      if (originalCustomEvent) Object.defineProperty(globalThis, 'CustomEvent', originalCustomEvent);
      else Reflect.deleteProperty(globalThis, 'CustomEvent');
    }
  });
});
