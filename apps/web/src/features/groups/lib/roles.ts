import type { GroupRole } from '@wysp/shared';

export const ROLE_LABEL: Record<GroupRole, string> = { ADMIN: 'Admin', MEMBER: 'Member' };
export const ROLE_HELP: Record<GroupRole, string> = {
  MEMBER:
    'Members can update the status of tasks assigned to them. They can’t create tasks or manage members.',
  ADMIN: 'Admins manage members, projects and group tasks, and can invite others.',
};
