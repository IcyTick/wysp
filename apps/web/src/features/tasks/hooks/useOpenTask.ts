import { useCallback } from 'react';
import { useSearchParams } from 'react-router';
import type { TaskDto } from '@wysp/shared';
import { localToday } from '@/shared/lib/dates';
import { useEffect, useState } from 'react';

/** The selected task lives in `?task=<id>` so details are linkable and survive refresh/back. */
export function useOpenTask() {
  const [sp, setSp] = useSearchParams();
  const taskId = sp.get('task');
  const open = useCallback(
    (t: Pick<TaskDto, 'id'> & { updatedAt?: string }) =>
      setSp(
        (p) => {
          const n = new URLSearchParams(p);
          n.set('task', t.id);
          return n;
        },
        { state: t.updatedAt ? { expectedUpdatedAt: t.updatedAt } : undefined },
      ),
    [setSp],
  );
  const close = useCallback(
    () =>
      setSp((p) => {
        const n = new URLSearchParams(p);
        n.delete('task');
        return n;
      }),
    [setSp],
  );
  return { taskId, open, close };
}

/** Local "today" that rolls over at midnight while the app stays open. */
export function useToday() {
  const [today, setToday] = useState(localToday);
  useEffect(() => {
    const t = setInterval(
      () => setToday((cur) => (localToday() !== cur ? localToday() : cur)),
      60_000,
    );
    return () => clearInterval(t);
  }, []);
  return today;
}
