import type {
  CreateGroupInput,
  GroupDetailDto,
  GroupRole,
  GroupSummaryDto,
  InvitationDto,
  InviteMemberInput,
  UpdateGroupInput,
} from '@wysp/shared';
import { del, get, patch, post } from '@/shared/api/client';

export const groupsApi = {
  list: () => get<GroupSummaryDto[]>('/v1/groups'),
  get: (id: string) => get<GroupDetailDto>(`/v1/groups/${id}`),
  create: (i: CreateGroupInput) => post<GroupSummaryDto>('/v1/groups', i),
  update: (id: string, i: UpdateGroupInput) => patch<void>(`/v1/groups/${id}`, i),
  remove: (id: string) => del(`/v1/groups/${id}`),
  changeRole: (id: string, userId: string, role: GroupRole) =>
    patch<void>(`/v1/groups/${id}/members/${userId}`, { role }),
  removeMember: (id: string, userId: string) =>
    del<{ groupDeleted: boolean }>(`/v1/groups/${id}/members/${userId}`),
  invite: (id: string, i: InviteMemberInput) =>
    post<InvitationDto>(`/v1/groups/${id}/invitations`, i),
  revokeInvitation: (id: string, invitationId: string) =>
    del(`/v1/groups/${id}/invitations/${invitationId}`),
  myInvitations: () => get<InvitationDto[]>('/v1/invitations/mine'),
  previewInvitation: (token: string) => post<InvitationDto>('/v1/invitations/preview', { token }),
  acceptToken: (token: string) => post<{ groupId: string }>('/v1/invitations/accept', { token }),
  acceptInvitation: (id: string) => post<{ groupId: string }>(`/v1/invitations/${id}/accept`),
  declineInvitation: (id: string) => post(`/v1/invitations/${id}/decline`),
};
