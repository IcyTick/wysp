import { useEffect, type PropsWithChildren } from 'react';
import { useUiStore } from '@/stores/ui.store';

/** Resolves Light / Dark / System to a concrete data-theme on <html>. */
export function ThemeProvider({ children }: PropsWithChildren) {
  const theme = useUiStore((s) => s.theme);
  const reduceMotion = useUiStore((s) => s.reduceMotion);

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = String(reduceMotion);
  }, [reduceMotion]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  return <>{children}</>;
}
