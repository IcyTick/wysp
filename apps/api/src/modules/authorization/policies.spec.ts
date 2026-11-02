import * as p from './policies';

const admin = { userId: 'a', role: 'ADMIN', isPersonal: false } as const;
const member = { userId: 'm', role: 'MEMBER', isPersonal: false } as const;
const owner = { userId: 'o', role: 'ADMIN', isPersonal: true } as const;

describe('access policies', () => {
  it('admins manage tasks, members and the workspace', () => {
    expect(p.canCreateTask(admin)).toBe(true);
    expect(p.canDeleteTask(admin)).toBe(true);
    expect(p.canAssignTask(admin)).toBe(true);
    expect(p.canManageMembers(admin)).toBe(true);
    expect(p.canManageWorkspace(admin)).toBe(true);
    expect(p.canUpdateTask(admin, { assigneeId: 'someone-else' }, ['title', 'priority'])).toBe(
      true,
    );
  });

  it('members cannot create, delete, assign or manage members', () => {
    expect(p.canCreateTask(member)).toBe(false);
    expect(p.canDeleteTask(member)).toBe(false);
    expect(p.canAssignTask(member)).toBe(false);
    expect(p.canManageMembers(member)).toBe(false);
    expect(p.canManageWorkspace(member)).toBe(false);
  });

  it('members may change ONLY the status of a task assigned to them', () => {
    expect(p.canUpdateTask(member, { assigneeId: 'm' }, ['status'])).toBe(true);
    expect(p.canUpdateTask(member, { assigneeId: 'm' }, ['status', 'title'])).toBe(false);
    expect(p.canUpdateTask(member, { assigneeId: 'm' }, ['priority'])).toBe(false);
    expect(p.canUpdateTask(member, { assigneeId: 'x' }, ['status'])).toBe(false);
    expect(p.canUpdateTask(member, { assigneeId: null }, ['status'])).toBe(false);
  });

  it('members may tick subtasks of tasks assigned to them, nothing else about subtasks', () => {
    expect(p.canToggleSubtask(member, { assigneeId: 'm' })).toBe(true);
    expect(p.canToggleSubtask(member, { assigneeId: 'x' })).toBe(false);
    expect(p.canToggleSubtask(admin, { assigneeId: null })).toBe(true);
    expect(p.canUpdateTask(member, { assigneeId: 'm' }, ['subtasks'])).toBe(false); // add/rename/delete stays admin-only
  });

  it('a personal workspace can never be shared or left', () => {
    expect(p.canCreateTask(owner)).toBe(true);
    expect(p.canManageMembers(owner)).toBe(false);
    expect(p.canLeaveWorkspace(owner)).toBe(false);
    expect(p.canLeaveWorkspace(member)).toBe(true);
  });
});
