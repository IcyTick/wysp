import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createGuestTask,
  getGuestTask,
  initGuestData,
  listGuestTasks,
  removeGuestTask,
  restoreGuestTask,
  completeGuestTask,
  updateGuestTask,
} from '../../features/auth/lib/guest-storage.ts';

const memoryStore = new Map<string, string>();
globalThis.localStorage = {
  getItem: (key: string) => memoryStore.get(key) ?? null,
  setItem: (key: string, value: string) => memoryStore.set(key, value),
  removeItem: (key: string) => memoryStore.delete(key),
  clear: () => memoryStore.clear(),
  length: 0,
  key: () => null,
};

describe('v0.2 / تناسب عملکردی / مدیریت وظایف', () => {
  beforeEach(() => {
    memoryStore.clear();
    initGuestData();
  });

  it('TC-FS-01 | ایجاد وظیفه با تمام فیلدهای ارائه‌شده و مشاهده آن', () => {
    const created = createGuestTask({
      title: 'Prepare release notes',
      description: 'Summarize the v0.2 changes.',
      startDate: '2026-12-10',
      startTime: '09:00',
      dueDate: '2026-12-10',
      dueTime: '11:00',
      status: 'IN_PROGRESS',
    });

    assert.deepEqual(
      {
        title: created.title,
        description: created.description,
        startDate: created.startDate,
        startTime: created.startTime,
        dueDate: created.dueDate,
        dueTime: created.dueTime,
        status: created.status,
      },
      {
        title: 'Prepare release notes',
        description: 'Summarize the v0.2 changes.',
        startDate: '2026-12-10',
        startTime: '09:00',
        dueDate: '2026-12-10',
        dueTime: '11:00',
        status: 'IN_PROGRESS',
      },
    );
    assert.equal(getGuestTask(created.id).id, created.id);
  });

  it('TC-FS-02 | نمایش وظیفه ایجادشده در فهرست وظایف', () => {
    const created = createGuestTask({ title: 'List view verification' });
    const list = listGuestTasks({});
    assert.ok(list.items.some((task) => task.id === created.id));
    assert.ok(list.total >= 1);
  });

  it('TC-FS-03 | نمایش وظیفه سررسیدشده امروز در فهرست Today', () => {
    const today = '2026-12-10';
    const created = createGuestTask({ title: 'Today list task', dueDate: today });
    const todayTasks = listGuestTasks({ due: 'today', today }).items;
    assert.ok(todayTasks.some((task) => task.id === created.id));
  });

  it('TC-FS-16 | نمایش وظیفه سررسیدگذشته در بخش Today', () => {
    const overdue = createGuestTask({ title: 'Overdue Today item', dueDate: '2026-12-09' });
    const overdueTasks = listGuestTasks({ due: 'overdue', today: '2026-12-10' }).items;
    assert.ok(overdueTasks.some((task) => task.id === overdue.id));
  });

  it('TC-FS-04 | ویرایش عنوان، توضیحات، تاریخ، ساعت و وضعیت وظیفه', () => {
    const task = createGuestTask({ title: 'Draft', description: 'Old description' });
    const updated = updateGuestTask(task.id, {
      title: 'Final version',
      description: 'Approved description',
      startDate: '2026-12-11',
      startTime: '08:30',
      dueDate: '2026-12-11',
      dueTime: '10:45',
      status: 'IN_PROGRESS',
    });

    assert.equal(updated.title, 'Final version');
    assert.equal(updated.description, 'Approved description');
    assert.equal(updated.startDate, '2026-12-11');
    assert.equal(updated.startTime, '08:30');
    assert.equal(updated.dueDate, '2026-12-11');
    assert.equal(updated.dueTime, '10:45');
    assert.equal(updated.status, 'IN_PROGRESS');
    assert.equal(listGuestTasks({}).items.find((item) => item.id === task.id)?.title, 'Final version');
  });

  it('TC-FS-05 | تغییر وضعیت از انجام‌نشده به تکمیل‌شده و بازگردانی', () => {
    const task = createGuestTask({ title: 'Toggle completion' });
    const completed = completeGuestTask(task.id);
    assert.equal(completed.status, 'DONE');
    assert.ok(completed.completedAt);

    const reopened = restoreGuestTask(task.id);
    assert.equal(reopened.status, 'TODO');
    assert.equal(reopened.completedAt, null);
  });

  it('TC-FS-06 | حذف وظیفه و حذف آن از فهرست و جزئیات', () => {
    const task = createGuestTask({ title: 'Delete this task' });
    removeGuestTask(task.id);
    assert.ok(!listGuestTasks({}).items.some((item) => item.id === task.id));
    assert.throws(() => getGuestTask(task.id), (error: any) => error.status === 404);
  });

  it('TC-FS-07 | افراز هم‌ارزی عنوان: ورودی خالی و فقط نماد نامعتبر است', () => {
    for (const title of ['', '   ', '---', '!!!']) {
      assert.throws(
        () => createGuestTask({ title }),
        (error: any) => error.status === 400 && error.code === 'VALIDATION_FAILED',
      );
    }
  });

  it('TC-FS-08 | افراز هم‌ارزی تاریخ و ساعت: قالب نامعتبر یا بازه زمانی ناسازگار رد می‌شود', () => {
    const invalidInputs = [
      { title: 'Impossible date', dueDate: '2026-02-31' },
      { title: 'Invalid time', dueDate: '2026-12-10', dueTime: '25:30' },
      { title: 'Time without date', dueTime: '09:00' },
      { title: 'Start without end', startDate: '2026-12-10' },
      { title: 'End before start', startDate: '2026-12-11', dueDate: '2026-12-10' },
      {
        title: 'End time before start time',
        startDate: '2026-12-10', startTime: '11:00',
        dueDate: '2026-12-10', dueTime: '09:00',
      },
    ];
    for (const input of invalidInputs) {
      assert.throws(
        () => createGuestTask(input),
        (error: any) => error.status === 400 && error.code === 'VALIDATION_FAILED',
      );
    }
  });

  it('TC-FS-09 | تحلیل مقدار مرزی عنوان: حداقل یک نویسه و حداکثر ۲۰۰ نویسه پذیرفته می‌شود', () => {
    assert.equal(createGuestTask({ title: 'A' }).title, 'A');
    const maxTitle = 'A'.repeat(200);
    assert.equal(createGuestTask({ title: maxTitle }).title.length, 200);
  });

  it('TC-FS-10 | تحلیل مقدار مرزی عنوان: ۲۰۱ نویسه رد می‌شود', () => {
    assert.throws(
      () => createGuestTask({ title: 'A'.repeat(201) }),
      (error: any) => error.status === 400 && error.code === 'VALIDATION_FAILED',
    );
  });

  it('TC-FS-11 | تحلیل مقدار مرزی ساعت: ۰۰:۰۰ و ۲۳:۵۹ پذیرفته می‌شوند', () => {
    const task = createGuestTask({
      title: 'Clock boundaries',
      startDate: '2026-12-10', startTime: '00:00',
      dueDate: '2026-12-10', dueTime: '23:59',
    });
    assert.equal(task.startTime, '00:00');
    assert.equal(task.dueTime, '23:59');
  });

  it('TC-FS-12 | تحلیل مقدار مرزی ساعت: ۲۴:۰۰ خارج از دامنه و نامعتبر است', () => {
    assert.throws(
      () => createGuestTask({ title: 'Invalid upper time', dueDate: '2026-12-10', dueTime: '24:00' }),
      (error: any) => error.status === 400 && error.code === 'VALIDATION_FAILED',
    );
  });

  it('TC-FS-13 | تاریخ کبیسه معتبر پذیرفته و تاریخ نامعتبر رد می‌شود', () => {
    const leap = createGuestTask({ title: 'Leap day', dueDate: '2028-02-29' });
    assert.equal(leap.dueDate, '2028-02-29');
    assert.throws(
      () => createGuestTask({ title: 'Invalid leap day', dueDate: '2027-02-29' }),
      (error: any) => error.status === 400 && error.code === 'VALIDATION_FAILED',
    );
  });

  it('TC-FS-14 | حذف تاریخ شروع یا پایان، ساعت وابسته را نیز پاک می‌کند', () => {
    const task = createGuestTask({
      title: 'Clear date and time',
      startDate: '2026-12-10', startTime: '09:00',
      dueDate: '2026-12-10', dueTime: '11:00',
    });
    const updated = updateGuestTask(task.id, { startDate: null, dueDate: null });
    assert.equal(updated.startDate, null);
    assert.equal(updated.startTime, null);
    assert.equal(updated.dueDate, null);
    assert.equal(updated.dueTime, null);
  });

  it('TC-FS-15 | ویرایش شناسه‌ای که وجود ندارد با خطای Not Found رد می‌شود', () => {
    assert.throws(
      () => updateGuestTask('missing-task', { title: 'No task' }),
      (error: any) => error.status === 404,
    );
  });
});
