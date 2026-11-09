import type { GroupRole, TaskDto } from '@wysp/shared';
import { useUser } from '@/features/auth/api/session';
import { useGroup } from './queries';

export interface WorkspaceRole {
  isPersonal: boolean;
  role: GroupRole | undefined;
  isAdmin: boolean;
  loading: boolean;
  userId: string;
}

/**
 * The caller's role in a workspace, for showing/hiding controls. The API remains the authority (it enforces the
 * same rules from policies.ts); this only avoids offering buttons that would be refused.
 * No groupId (or the personal workspace) = the caller is the owner/admin.
 */
export function useWorkspaceRole(groupId?: string | null): WorkspaceRole {
  const user = useUser();
  const personal = !groupId || groupId === user.personalWorkspaceId;
  const group = useGroup(personal ? null : groupId);
  return {
    isPersonal: personal,
    role: personal ? 'ADMIN' : group.data?.role,
    isAdmin: personal || group.data?.role === 'ADMIN',
    loading: !personal && group.isPending,
    userId: user.id,
  };
}

/** What the caller may do with one task (mirrors canUpdateTask / canDeleteTask / canToggleSubtask). */
export function useTaskAccess(task: {
  groupId?: TaskDto['groupId'];
  assigneeId?: TaskDto['assigneeId'];
}) {
  const w = useWorkspaceRole(task.groupId);
  const mine = task.assigneeId === w.userId;
  return {
    canEdit: w.isAdmin,
    canDelete: w.isAdmin,
    canChangeStatus: w.isAdmin || mine,
    canTickSubtasks: w.isAdmin || mine,
    loading: w.loading,
  };
}
