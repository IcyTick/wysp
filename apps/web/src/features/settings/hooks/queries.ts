import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateProfileDto, UpdateUserSettingsDto, UserSettingsDto } from '@wysp/shared';
import { sessionKey } from '@/features/auth/api/session';
import { useUiStore } from '@/stores/ui.store';
import { getSettings, updateProfile, updateSettings } from '../api/settings.api';

export const settingsKey = ['settings'] as const;

export function useUserSettings() {
  const setTheme = useUiStore((s) => s.setTheme);
  const setReduceMotion = useUiStore((s) => s.setReduceMotion);

  return useQuery({
    queryKey: settingsKey,
    queryFn: async () => {
      const data = await getSettings();
      if (data?.theme) setTheme(data.theme);
      if (data?.reduceMotion !== undefined) setReduceMotion(data.reduceMotion);
      return data;
    },
    staleTime: 5 * 60_000,
  });
}

export function useUpdateUserSettings() {
  const qc = useQueryClient();
  const setTheme = useUiStore((s) => s.setTheme);
  const setReduceMotion = useUiStore((s) => s.setReduceMotion);

  return useMutation({
    mutationFn: (dto: UpdateUserSettingsDto) => updateSettings(dto),
    onMutate: async (dto) => {
      await qc.cancelQueries({ queryKey: settingsKey });
      const prev = qc.getQueryData<UserSettingsDto>(settingsKey);

      if (dto.theme) setTheme(dto.theme);
      if (dto.reduceMotion !== undefined) setReduceMotion(dto.reduceMotion);

      if (prev) {
        qc.setQueryData<UserSettingsDto>(settingsKey, {
          ...prev,
          ...dto,
          updatedAt: new Date().toISOString(),
        });
      }

      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        qc.setQueryData(settingsKey, ctx.prev);
        if (ctx.prev.theme) setTheme(ctx.prev.theme);
        if (ctx.prev.reduceMotion !== undefined) setReduceMotion(ctx.prev.reduceMotion);
      }
    },
    onSuccess: (data) => {
      qc.setQueryData(settingsKey, data);
      if (data.theme) setTheme(data.theme);
      if (data.reduceMotion !== undefined) setReduceMotion(data.reduceMotion);
    },
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: UpdateProfileDto) => updateProfile(dto),
    onSuccess: (updatedUser) => {
      qc.setQueryData(sessionKey, updatedUser);
    },
  });
}
