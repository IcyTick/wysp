import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ThemePreference } from '@wysp/shared';

export type Language = 'en' | 'fa';

/**
 * Client-only UI state. Server data belongs in TanStack Query, never here.
 * Persisted key "wysp-ui" is also read by the inline script in index.html to avoid a theme flash.
 */
export interface UiState {
  theme: ThemePreference;
  language: Language;
  sidebarCollapsed: boolean;
  reduceMotion: boolean;
  deletionEffects: boolean;
  setTheme: (theme: ThemePreference) => void;
  setLanguage: (language: Language) => void;
  toggleSidebar: () => void;
  setReduceMotion: (value: boolean) => void;
  setDeletionEffects: (value: boolean) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: 'dark',
      language: 'en',
      sidebarCollapsed: false,
      reduceMotion: false,
      deletionEffects: true,
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      setDeletionEffects: (deletionEffects) => set({ deletionEffects }),
    }),
    { name: 'wysp-ui' },
  ),
);
