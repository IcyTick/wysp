import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type PropsWithChildren } from 'react';

export function QueryProvider({ children }: PropsWithChildren) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true },
        },
      }),
  );

  // Sync guest tasks across browser tabs so deleted/edited tasks are detected immediately.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'wysp_guest_tasks' || e.key === 'wysp_guest_deleted_tasks') {
        void client.invalidateQueries({ queryKey: ['tasks'] });
        void client.invalidateQueries({ queryKey: ['projects'] });
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [client]);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
