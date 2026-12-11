import { describe, it } from 'node:test';
import assert from 'node:assert';
import type { TaskDto } from '@wysp/shared';
import { getLocalDateKey, groupTasks } from '../features/tasks/lib/grouping.ts';

function mkTask(over: Partial<TaskDto>): TaskDto {
  return {
    id: over.id ?? 't-1',
    groupId: 'g-1',
    projectId: over.projectId ?? null,
    project: over.project ?? null,
    creatorId: 'u-1',
    assigneeId: null,
    assignee: null,
    title: over.title ?? 'Task',
    description: over.description ?? null,
    status: over.status ?? 'TODO',
    priority: over.priority ?? 'MEDIUM',
    startDate: over.startDate ?? null,
    startTime: over.startTime ?? null,
    dueDate: over.dueDate ?? null,
    dueTime: over.dueTime ?? null,
    category: null,
    completedAt: over.completedAt ?? null,
    createdAt: '2026-11-25T08:00:00.000Z',
    updatedAt: '2026-11-25T08:00:00.000Z',
    tags: [],
    subtasks: [],
  };
}

describe('task grouping', () => {
  const TODAY = '2026-11-25';

  it('groups tasks by completion (active first, completed second)', () => {
    const tasks = [
      mkTask({ id: '1', status: 'DONE', title: 'Done' }),
      mkTask({ id: '2', status: 'TODO', title: 'Open' }),
      mkTask({ id: '3', status: 'IN_PROGRESS', title: 'Working' }),
    ];
    const groups = groupTasks(tasks, 'completion', TODAY, 'en');
    assert.strictEqual(groups.length, 2);
    assert.strictEqual(groups[0]!.key, 'active');
    assert.strictEqual(groups[0]!.tasks.length, 2);
    assert.strictEqual(groups[1]!.key, 'completed');
    assert.strictEqual(groups[1]!.tasks.length, 1);
  });

  it('groups tasks by due date chronologically with undated last', () => {
    const tasks = [
      mkTask({ id: '1', dueDate: null, title: 'Undated' }),
      mkTask({ id: '2', dueDate: '2026-11-28', title: 'Future' }),
      mkTask({ id: '3', dueDate: '2026-11-24', title: 'Past' }),
    ];
    const groups = groupTasks(tasks, 'due', TODAY, 'en');
    assert.deepStrictEqual(
      groups.map((g) => g.key),
      ['2026-11-24', '2026-11-28', 'no-date'],
    );
  });

  it('uses the start date when no due date exists and does not mark completed tasks overdue', () => {
    const groups = groupTasks(
      [
        mkTask({ id: '1', startDate: '2026-11-24' }),
        mkTask({ id: '2', dueDate: '2026-11-24', status: 'DONE' }),
      ],
      'due',
      TODAY,
    );
    assert.deepStrictEqual(
      groups.map((group) => group.key),
      ['2026-11-24'],
    );
    assert.strictEqual(groups[0]!.tasks.length, 2);
    assert.ok(!groups[0]!.label.includes('Overdue'));
  });

  it('groups tasks by dueTime, priority, and status', () => {
    const tasks = [
      mkTask({ id: '1', dueDate: TODAY, dueTime: '09:00', priority: 'LOW', status: 'TODO' }),
      mkTask({
        id: '2',
        dueDate: TODAY,
        dueTime: '18:30',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
      }),
    ];
    assert.deepStrictEqual(
      groupTasks(tasks, 'dueTime', TODAY, 'en').map((g) => g.key),
      ['morning', 'evening'],
    );
    assert.deepStrictEqual(
      groupTasks(tasks, 'priority', TODAY, 'en').map((g) => g.key),
      ['HIGH', 'LOW'],
    );
    assert.deepStrictEqual(
      groupTasks(tasks, 'status', TODAY, 'en').map((g) => g.key),
      ['IN_PROGRESS', 'TODO'],
    );
  });

  it('places due-time boundaries and missing times into the expected buckets', () => {
    const groups = groupTasks(
      [
        mkTask({ id: '09', dueTime: '09:59' }),
        mkTask({ id: '12', dueTime: '12:00' }),
        mkTask({ id: '17', dueTime: '17:00' }),
        mkTask({ id: 'start', startTime: '11:00' }),
        mkTask({ id: 'none' }),
      ],
      'dueTime',
      TODAY,
    );
    assert.deepStrictEqual(
      groups.map((group) => [group.key, group.tasks.map((task) => task.id)]),
      [
        ['morning', ['09', 'start']],
        ['afternoon', ['12']],
        ['evening', ['17']],
        ['no-time', ['none']],
      ],
    );
  });

  it('returns no groups for empty input and a single group for no grouping', () => {
    assert.deepStrictEqual(groupTasks([], 'completion', TODAY), []);
    const tasks = [mkTask({ id: '1' }), mkTask({ id: '2' })];
    assert.deepStrictEqual(groupTasks(tasks, 'none', TODAY), [
      { key: 'all', label: 'All tasks', tasks },
    ]);
  });

  it('sorts project groups alphabetically and keeps Inbox last', () => {
    const tasks = [
      mkTask({ id: 'z', project: { id: 'z', name: 'Zeta', color: 'CYAN', status: 'ACTIVE' } }),
      mkTask({ id: 'inbox' }),
      mkTask({ id: 'a', project: { id: 'a', name: 'Alpha', color: 'AMBER', status: 'ACTIVE' } }),
    ];
    assert.deepStrictEqual(
      groupTasks(tasks, 'project', TODAY).map((group) => [group.key, group.label]),
      [
        ['a', 'Alpha'],
        ['z', 'Zeta'],
        ['inbox', 'Inbox'],
      ],
    );
  });

  it('extracts local YYYY-MM-DD date key from ISO timestamps', () => {
    const now = new Date();
    const expected = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    assert.strictEqual(getLocalDateKey(now.toISOString()), expected);
    assert.strictEqual(getLocalDateKey(null), null);
    assert.strictEqual(getLocalDateKey('invalid-date'), null);
  });
});
