import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import type { TaskDto } from '@wysp/shared';
import { localToday } from '@/shared/lib/dates';
import { useT } from '@/shared/lib/i18n';
import { useToast } from '@/shared/ui';
import { verifyTaskAccess } from '../lib/task-access';

/** The selected task lives in `?task=<id>` so details are linkable; blocks opening deleted/stale versions. */
export function useOpenTask() {
  const [sp, setSp] = useSearchParams();
  const qc = useQueryClient();
  const toast = useToast();
  const { lang } = useT();
  const taskId = sp.get('task');

  const close = useCallback(
    () =>
      setSp(
        (p) => {
          const n = new URLSearchParams(p);
          n.delete('task');
          return n;
        },
        { replace: true, state: null },
      ),
    [setSp],
  );

  const open = useCallback(
    async (t: Pick<TaskDto, 'id'> & { updatedAt?: string }) => {
      const verified = await verifyTaskAccess({
        qc,
        taskId: t.id,
        expectedUpdatedAt: t.updatedAt,
        lang,
        toast,
        onDeleted: () => {
          if (new URLSearchParams(window.location.search).get('task') === t.id) {
            close();
          }
        },
      });
      if (!verified) return;

      setSp(
        (p) => {
          const n = new URLSearchParams(p);
          n.set('task', verified.id);
          return n;
        },
        { state: { expectedUpdatedAt: verified.updatedAt } },
      );
    },
    [qc, lang, toast, close, setSp],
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
