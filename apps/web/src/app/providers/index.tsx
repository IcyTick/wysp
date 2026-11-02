import type { PropsWithChildren } from 'react';
import { QueryProvider } from './QueryProvider';
import { ToastProvider } from '@/shared/ui/Toast';
import { ThemeProvider } from './ThemeProvider';

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <ThemeProvider>
      <QueryProvider>
        <ToastProvider>{children}</ToastProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
