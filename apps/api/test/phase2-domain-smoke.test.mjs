import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { todayIn } from '../src/common/dates.ts';
import { inferInitialTaskStatus } from '../src/modules/tasks/task-status.ts';

describe('Phase 2 smoke tests: timezone-aware calendar date and initial task status', () => {
  it('keeps the UTC calendar date when the UTC day has not changed', () => {
    assert.equal(todayIn('UTC', new Date('2026-10-23T21:00:00.000Z')), '2026-10-23');
  });

  it('moves to the next date in Tehran while UTC is still on the previous date', () => {
    assert.equal(todayIn('Asia/Tehran', new Date('2026-10-23T21:00:00.000Z')), '2026-10-24');
  });

  it('does not move the Tehran date immediately before local midnight', () => {
    assert.equal(todayIn('Asia/Tehran', new Date('2026-10-23T20:29:59.000Z')), '2026-10-23');
  });

  it('moves the Tehran date at local midnight', () => {
    assert.equal(todayIn('Asia/Tehran', new Date('2026-10-23T20:30:00.000Z')), '2026-10-24');
  });

  it('keeps the previous Los Angeles date before local midnight', () => {
    assert.equal(todayIn('America/Los_Angeles', new Date('2026-10-24T06:59:59.000Z')), '2026-10-23');
  });

  it('moves the Los Angeles date at local midnight', () => {
    assert.equal(todayIn('America/Los_Angeles', new Date('2026-10-24T07:00:00.000Z')), '2026-10-24');
  });

  it('falls back to the UTC date for an unknown time zone', () => {
    assert.equal(todayIn('Invalid/Timezone', new Date('2026-10-23T21:00:00.000Z')), '2026-10-23');
  });

  it('sets a task in progress when its start and due dates are today', () => {
    assert.equal(inferInitialTaskStatus('2026-10-24', '2026-10-24', '2026-10-24'), 'IN_PROGRESS');
  });

  it('sets a task in progress when today is the start date and due date is later', () => {
    assert.equal(inferInitialTaskStatus('2026-10-24', '2026-10-28', '2026-10-24'), 'IN_PROGRESS');
  });

  it('sets a task in progress when today is the due date and start date is earlier', () => {
    assert.equal(inferInitialTaskStatus('2026-10-20', '2026-10-24', '2026-10-24'), 'IN_PROGRESS');
  });

  it('sets a task in progress when today is inside its scheduled date range', () => {
    assert.equal(inferInitialTaskStatus('2026-10-20', '2026-10-28', '2026-10-24'), 'IN_PROGRESS');
  });

  it('keeps a task TODO when its start date is in the future', () => {
    assert.equal(inferInitialTaskStatus('2026-10-25', '2026-10-28', '2026-10-24'), 'TODO');
  });

  it('keeps a task TODO when its due date is in the past', () => {
    assert.equal(inferInitialTaskStatus('2026-10-20', '2026-10-23', '2026-10-24'), 'TODO');
  });

  it('keeps a task TODO when the start date is missing', () => {
    assert.equal(inferInitialTaskStatus(null, '2026-10-28', '2026-10-24'), 'TODO');
  });

  it('keeps a task TODO when the due date is missing', () => {
    assert.equal(inferInitialTaskStatus('2026-10-20', null, '2026-10-24'), 'TODO');
  });
});
