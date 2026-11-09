import type { GroupRole, InvitationStatus } from './index';

export const GROUP_LIMITS = { nameMax: 80, descriptionMax: 500 } as const;

export interface GroupSummaryDto {
  id: string;
  name: string;
  description: string | null;
  /** true for the caller's personal workspace */
  isPersonal: boolean;
  /** the caller's role in this group */
  role: GroupRole;
  memberCount: number;
  openTaskCount: number;
  /** open tasks assigned to the caller */
  assignedToMeCount: number;
  createdAt: string;
}

export interface GroupMemberDto {
  userId: string;
  name: string;
  /** visible to group admins only */
  email: string | null;
  role: GroupRole;
  joinedAt: string;
  openAssignedCount: number;
}

export interface InvitationDto {
  id: string;
  groupId: string;
  groupName: string;
  email: string;
  role: GroupRole;
  status: InvitationStatus;
  createdAt: string;
  expiresAt: string;
  invitedBy: { id: string; name: string };
}

export interface GroupDetailDto extends GroupSummaryDto {
  members: GroupMemberDto[];
  /** pending invitations; admins only (empty for members) */
  invitations: InvitationDto[];
  projectCount: number;
}

export interface CreateGroupInput {
  name: string;
  description?: string | null;
}
export type UpdateGroupInput = Partial<CreateGroupInput>;
export interface InviteMemberInput {
  email: string;
  role?: GroupRole;
}
