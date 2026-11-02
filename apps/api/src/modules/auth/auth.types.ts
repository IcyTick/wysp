import type { Request } from 'express';
import type { GroupRole } from '@prisma/client';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export interface GroupMembership {
  groupId: string;
  userId: string;
  role: GroupRole;
  /** True for a user's personal workspace. */
  isPersonal: boolean;
}

export interface AuthenticatedRequest extends Request {
  id?: string;
  user: SessionUser;
  sessionId: string;
  membership?: GroupMembership;
}
