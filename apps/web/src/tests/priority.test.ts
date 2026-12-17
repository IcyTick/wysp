import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PRIORITY } from '@wysp/shared';
import { getPriorityLabel } from '../features/tasks/lib/display.ts';

describe('task priority display', () => {
  it('labels every priority in English and Persian', () => {
    const labels = {
      HIGH: ['High', 'زیاد'],
      MEDIUM: ['Medium', 'متوسط'],
      LOW: ['Low', 'کم'],
    } as const;

    for (const priority of PRIORITY) {
      assert.equal(getPriorityLabel(priority, 'en'), labels[priority][0]);
      assert.equal(getPriorityLabel(priority, 'fa'), labels[priority][1]);
    }
  });
});
