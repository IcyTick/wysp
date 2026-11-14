import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ThemePreference } from '@wysp/shared';

/**
 * Client-only UI state. Server data belongs in TanStack Query, never here.
 * Persisted key "wysp-ui" is also read by the inline script in index.html to avoid a theme flash.
 */
interface UiState {
  theme: ThemePreference;
  sidebarCollapsed: boolean;
  reduceMotion: boolean;
  deletionEffects: boolean;
  setTheme: (theme: ThemePreference) => void;
  toggleSidebar: () => void;
  setReduceMotion: (value: boolean) => void;
  setDeletionEffects: (value: boolean) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: 'dark',
      sidebarCollapsed: false,
      reduceMotion: false,
      deletionEffects: true,
      setTheme: (theme) => set({ theme }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      setDeletionEffects: (deletionEffects) => set({ deletionEffects }),
    }),
    { name: 'wysp-ui' },
  ),
);
