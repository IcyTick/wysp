import type { GroupMembership } from '../auth/auth.types';

/**
 * ACCESS RULES — the single, pure, unit-tested definition (docs/06-backend-foundation.md §Access rules).
 * Services call these after loading the caller's membership; they never re-implement the rules.
 *
 *            │ read │ create/edit/delete/assign tasks │ update status of OWN assigned task │ manage members/invites │ leave
 *  ADMIN     │  ✔   │ ✔                               │ ✔                                  │ ✔ (not personal)       │ ✔ (not last admin, not personal)
 *  MEMBER    │  ✔   │ ✘                               │ ✔ (status only)                    │ ✘                      │ ✔
 *  non-member│  ✘   │ ✘                               │ ✘                                  │ ✘                      │ —
 * A personal workspace has one member (the owner, ADMIN) — it can't be shared, invited into or left.
 */
type M = Pick<GroupMembership, 'role' | 'userId' | 'isPersonal'>;

/** Fields a MEMBER may change on a task assigned to them. */
export const MEMBER_EDITABLE_TASK_FIELDS = ['status'] as const;

/** Ticking a subtask is progress, not editing: allowed on tasks assigned to you. */
export const canToggleSubtask = (m: M, task: { assigneeId: string | null }) =>
  isAdmin(m) || task.assigneeId === m.userId;

export const isAdmin = (m: M) => m.role === 'ADMIN';

export const canReadWorkspace = (_m: M) => true; // membership is the read permission

export const canManageWorkspace = (m: M) => isAdmin(m); // rename, projects, tags
export const canManageMembers = (m: M) => isAdmin(m) && !m.isPersonal; // invite / remove / change role
export const canLeaveWorkspace = (m: M) => !m.isPersonal;

export const canCreateTask = (m: M) => isAdmin(m);
export const canDeleteTask = (m: M) => isAdmin(m);
export const canAssignTask = (m: M) => isAdmin(m);

/** `changedFields` = the task properties the request wants to modify. */
export function canUpdateTask(
  m: M,
  task: { assigneeId: string | null },
  changedFields: readonly string[],
): boolean {
  if (isAdmin(m)) return true;
  if (task.assigneeId !== m.userId) return false;
  return changedFields.every((f) => (MEMBER_EDITABLE_TASK_FIELDS as readonly string[]).includes(f));
}
