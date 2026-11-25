import { describe, it } from 'node:test';
import assert from 'node:assert';
import { ApiError } from '../shared/api/errors.ts';
import {
  classifyTaskError,
  getTaskErrorCopy,
  isTaskDeletedError,
  isTaskStaleError,
} from '../features/tasks/lib/task-errors.ts';

describe('task error classification and localization', () => {
  it('classifies TASK_DELETED and 404 as deleted/not_found', () => {
    const deleted = new ApiError(404, 'TASK_DELETED', 'Deleted');
    const missing = new ApiError(404, 'NOT_FOUND', 'Missing');
    assert.strictEqual(classifyTaskError(deleted), 'deleted');
    assert.strictEqual(isTaskDeletedError(deleted), true);
    assert.strictEqual(classifyTaskError(missing), 'not_found');
    assert.strictEqual(isTaskDeletedError(missing), true);
  });

  it('classifies STALE_TASK and 409 as stale', () => {
    const stale = new ApiError(409, 'STALE_TASK', 'Stale');
    const conflict = new ApiError(409, 'CONFLICT', 'Conflict');
    assert.strictEqual(classifyTaskError(stale), 'stale');
    assert.strictEqual(isTaskStaleError(stale), true);
    assert.strictEqual(classifyTaskError(conflict), 'stale');
    assert.strictEqual(isTaskStaleError(conflict), true);
  });

  it('returns localized English and Persian copy for deleted and stale tasks', () => {
    const deleted = new ApiError(404, 'TASK_DELETED', 'Deleted');
    const stale = new ApiError(409, 'STALE_TASK', 'Stale');

    const delEn = getTaskErrorCopy(deleted, 'en');
    const delFa = getTaskErrorCopy(deleted, 'fa');
    assert.ok(delEn.title.toLowerCase().includes('deleted'));
    assert.ok(delFa.title.includes('حذف'));

    const staleEn = getTaskErrorCopy(stale, 'en');
    const staleFa = getTaskErrorCopy(stale, 'fa');
    assert.ok(staleEn.title.toLowerCase().includes('outdated'));
    assert.ok(staleFa.title.includes('قدیمی'));
  });
});
