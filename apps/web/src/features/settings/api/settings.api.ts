import { api, patch } from '@/shared/api/client';
import type {
  ApiUser,
  UpdateProfileDto,
  UpdateUserSettingsDto,
  UserSettingsDto,
} from '@wysp/shared';

export const getSettings = () => api<UserSettingsDto>('/v1/users/me/settings');

export const updateSettings = (dto: UpdateUserSettingsDto) =>
  patch<UserSettingsDto>('/v1/users/me/settings', dto);

export const updateProfile = (dto: UpdateProfileDto) => patch<ApiUser>('/v1/users/me', dto);
