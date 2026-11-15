import { useEffect, type PropsWithChildren } from 'react';
import { useUiStore } from '@/stores/ui.store';

/** Resolves Light / Dark / System to a concrete data-theme, and language (en/fa) to lang & dir on <html>. */
export function ThemeProvider({ children }: PropsWithChildren) {
  const theme = useUiStore((s) => s.theme);
  const language = useUiStore((s) => s.language);
  const reduceMotion = useUiStore((s) => s.reduceMotion);

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = String(reduceMotion);
  }, [reduceMotion]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'fa' ? 'rtl' : 'ltr';
  }, [language]);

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
