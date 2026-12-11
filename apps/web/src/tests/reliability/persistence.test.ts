import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../../shared/api/errors.ts';
import {
  createGuestTask,
  getGuestTask,
  initGuestData,
  listGuestTasks,
  removeGuestTask,
  updateGuestTask,
  completeGuestTask,
} from '../../features/auth/lib/guest-storage.ts';

const memoryStore = new Map<string, string>();
let failTaskWrites = false;
globalThis.localStorage = {
  getItem: (key: string) => memoryStore.get(key) ?? null,
  setItem: (key: string, value: string) => {
    if (failTaskWrites && key === 'wysp_guest_tasks') {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    }
    memoryStore.set(key, value);
  },
  removeItem: (key: string) => memoryStore.delete(key),
  clear: () => memoryStore.clear(),
  length: 0,
  key: () => null,
};

describe('v0.2 / قابلیت اطمینان / ماندگاری داده‌های وظایف', () => {
  beforeEach(() => {
    failTaskWrites = false;
    memoryStore.clear();
    initGuestData();
  });

  it('TC-REL-01 | وظیفه پس از ایجاد در ذخیره‌ساز محلی قابل بازیابی است', () => {
    const task = createGuestTask({
      title: 'Persistence check',
      description: 'This data must survive page reload.',
      startDate: '2026-12-10', startTime: '09:15',
      dueDate: '2026-12-10', dueTime: '10:15',
    });

    // Re-read through the storage-backed API, not an in-memory object reference.
    const restored = getGuestTask(task.id);
    assert.equal(restored.title, task.title);
    assert.equal(restored.description, task.description);
    assert.equal(restored.startDate, '2026-12-10');
    assert.equal(restored.startTime, '09:15');
    assert.equal(restored.dueDate, '2026-12-10');
    assert.equal(restored.dueTime, '10:15');
  });

  it('TC-REL-02 | تغییرات و وضعیت وظیفه در ذخیره‌ساز محلی باقی می‌ماند', () => {
    const task = createGuestTask({ title: 'Before update' });
    updateGuestTask(task.id, { title: 'After update', description: 'Persisted edit' });
    completeGuestTask(task.id);

    const afterReload = getGuestTask(task.id);
    assert.equal(afterReload.title, 'After update');
    assert.equal(afterReload.description, 'Persisted edit');
    assert.equal(afterReload.status, 'DONE');
    assert.ok(afterReload.completedAt);
  });

  it('TC-REL-03 | داده‌های موجود با اجرای مجدد مقداردهی اولیه بازنویسی نمی‌شوند', () => {
    const task = createGuestTask({ title: 'Keep my task' });
    initGuestData();
    assert.equal(getGuestTask(task.id).title, 'Keep my task');
    assert.ok(listGuestTasks({}).items.some((item) => item.id === task.id));
  });

  it('TC-REL-04 | حذف وظیفه در فهرست بعدی نیز پایدار است', () => {
    const task = createGuestTask({ title: 'Persist deletion' });
    removeGuestTask(task.id);
    initGuestData();
    assert.ok(!listGuestTasks({}).items.some((item) => item.id === task.id));
    assert.throws(() => getGuestTask(task.id), (error: any) => error.status === 404);
  });
  it('TC-REL-05 | شکست نوشتن هنگام ایجاد وظیفه به‌صورت خطای کنترل‌شده گزارش می‌شود', () => {
    const before = memoryStore.get('wysp_guest_tasks');
    failTaskWrites = true;

    assert.throws(
      () => createGuestTask({ title: 'Storage failure on create' }),
      (error: unknown) =>
        error instanceof ApiError &&
        error.code === 'INTERNAL_ERROR' &&
        error.status === 500 &&
        error.message.includes('could not be saved'),
    );

    assert.equal(memoryStore.get('wysp_guest_tasks'), before);
  });

  it('TC-REL-06 | شکست نوشتن هنگام ویرایش، نسخه قبلی وظیفه را حفظ می‌کند', () => {
    const task = createGuestTask({ title: 'Persisted before failed update' });
    const before = memoryStore.get('wysp_guest_tasks');
    failTaskWrites = true;

    assert.throws(
      () => updateGuestTask(task.id, { title: 'This update must not be reported as saved' }),
      (error: unknown) => error instanceof ApiError && error.code === 'INTERNAL_ERROR',
    );

    assert.equal(memoryStore.get('wysp_guest_tasks'), before);
    assert.equal(getGuestTask(task.id).title, 'Persisted before failed update');
  });

});
