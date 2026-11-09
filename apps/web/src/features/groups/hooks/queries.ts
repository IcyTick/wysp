import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateGroupInput,
  GroupRole,
  InviteMemberInput,
  UpdateGroupInput,
} from '@wysp/shared';
import { groupsApi } from '../api/groups.api';

export const groupKeys = {
  all: ['groups'] as const,
  list: ['groups', 'list'] as const,
  detail: (id: string) => ['groups', 'detail', id] as const,
  mine: ['invitations', 'mine'] as const,
};

export const useGroups = () =>
  useQuery({ queryKey: groupKeys.list, queryFn: groupsApi.list, staleTime: 30_000 });
export const useGroup = (id: string | null | undefined) =>
  useQuery({
    queryKey: groupKeys.detail(id ?? ''),
    queryFn: () => groupsApi.get(id!),
    enabled: !!id,
    staleTime: 30_000,
    retry: (n, e) => (e as { status?: number }).status !== 404 && n < 1,
  });
export const useMyInvitations = () =>
  useQuery({ queryKey: groupKeys.mine, queryFn: groupsApi.myInvitations, staleTime: 30_000 });

/** Membership changes ripple into assignments (tasks), projects and the group lists. */
function useRefresh() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: groupKeys.all });
    void qc.invalidateQueries({ queryKey: groupKeys.mine });
    void qc.invalidateQueries({ queryKey: ['tasks'] });
    void qc.invalidateQueries({ queryKey: ['projects'] });
  };
}

export function useCreateGroup() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: CreateGroupInput) => groupsApi.create(i),
    onSuccess: refresh,
  });
}
export function useUpdateGroup(id: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: UpdateGroupInput) => groupsApi.update(id, i),
    onSuccess: refresh,
  });
}
export function useDeleteGroup() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: string) => groupsApi.remove(id), onSuccess: refresh });
}
export function useChangeRole(groupId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (v: { userId: string; role: GroupRole }) =>
      groupsApi.changeRole(groupId, v.userId, v.role),
    onSuccess: refresh,
  });
}
export function useRemoveMember(groupId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (userId: string) => groupsApi.removeMember(groupId, userId),
    onSuccess: refresh,
  });
}
export function useInvite(groupId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: InviteMemberInput) => groupsApi.invite(groupId, i),
    onSuccess: refresh,
  });
}
export function useRevokeInvitation(groupId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => groupsApi.revokeInvitation(groupId, id),
    onSuccess: refresh,
  });
}
export function useRespondToInvitation() {
  const refresh = useRefresh();
  return {
    accept: useMutation({
      mutationFn: (id: string) => groupsApi.acceptInvitation(id),
      onSuccess: refresh,
    }),
    decline: useMutation({
      mutationFn: (id: string) => groupsApi.declineInvitation(id),
      onSuccess: refresh,
    }),
    acceptToken: useMutation({
      mutationFn: (token: string) => groupsApi.acceptToken(token),
      onSuccess: refresh,
    }),
  };
}
