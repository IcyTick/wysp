import { useState, type KeyboardEvent } from 'react';
import type { TaskDto } from '@wysp/shared';
import { TASK_LIMITS } from '@wysp/shared';
import { ApiError } from '@/shared/api/client';
import { cn } from '@/shared/lib/cn';
import { toPersianDigits } from '@/shared/lib/dates';
import { useT } from '@/shared/lib/i18n';
import { Checkbox, IconButton, Progress, useToast } from '@/shared/ui';
import { getTaskErrorCopy, isTaskDeletedError, isTaskStaleError } from '../lib/task-errors';
import { useSubtaskMutations } from '../hooks/queries';
import { subtaskProgress } from '../lib/display';

/** Small steps: progress, tick, add, delete. Each change is persisted immediately through the API. */
export function SubtaskList({
  task,
  canEdit = true,
  canTick = true,
}: {
  task: TaskDto;
  canEdit?: boolean;
  canTick?: boolean;
}) {
  const { lang } = useT();
  const m = useSubtaskMutations(task.id);
  const toast = useToast();
  const [title, setTitle] = useState('');
  const { done, total } = subtaskProgress(task);
  const fail = (what: string) => (e: unknown) => {
    if (isTaskDeletedError(e) || isTaskStaleError(e)) {
      const copy = getTaskErrorCopy(e, lang);
      toast.show({ tone: 'error', title: copy.title, description: copy.message });
      return;
    }
    toast.show({
      tone: 'error',
      title: what,
      description:
        e instanceof ApiError
          ? e.message
          : lang === 'fa'
            ? 'لطفاً دوباره تلاش کنید.'
            : 'Please try again.',
    });
  };

  const add = () => {
    const t = title.trim();
    if (!t) return;
    m.add.mutate(
      { title: t, expectedUpdatedAt: task.updatedAt },
      {
        onSuccess: () => setTitle(''),
        onError: fail(lang === 'fa' ? 'افزودن مرحله انجام نشد' : 'Couldn’t add the step'),
      },
    );
  };

  return (
    <div data-testid="subtasks">
      {total > 0 ? (
        <Progress
          value={done}
          max={total}
          label={
            lang === 'fa'
              ? `${toPersianDigits(done)} از ${toPersianDigits(total)} مرحله انجام‌شده`
              : `${done} of ${total} small steps`
          }
        />
      ) : (
        <p className="text-meta text-ink-muted">
          {lang === 'fa' ? 'هنوز مرحله‌ای وجود ندارد.' : 'No small steps yet.'}
        </p>
      )}
      <ul className="mt-3 flex list-none flex-col gap-1 p-0">
        {task.subtasks.map((s) => (
          <li key={s.id} className="flex min-h-9 items-center gap-2" data-testid="subtask">
            <Checkbox
              checked={s.done}
              disabled={!canTick}
              onChange={(e) =>
                m.update.mutate(
                  { id: s.id, done: e.target.checked, expectedUpdatedAt: task.updatedAt },
                  {
                    onError: fail(
                      lang === 'fa' ? 'به‌روزرسانی مرحله انجام نشد' : 'Couldn’t update the step',
                    ),
                  },
                )
              }
              label={<span className={cn(s.done && 'text-ink-muted line-through')}>{s.title}</span>}
              className="flex-1"
            />
            {canEdit ? (
              <IconButton
                icon="close"
                label={
                  lang === 'fa' ? `حذف مرحله ${s.title}` : `Delete step ${s.title}`
                }
                variant="ghost"
                tooltip={false}
                className="size-8"
                onClick={() =>
                  m.remove.mutate(
                    { id: s.id, expectedUpdatedAt: task.updatedAt },
                    {
                      onError: fail(
                        lang === 'fa' ? 'حذف مرحله انجام نشد' : 'Couldn’t delete the step',
                      ),
                    },
                  )
                }
              />
            ) : null}
          </li>
        ))}
      </ul>
      {canEdit ? (
        <div className="mt-2">
          <label className="sr-only" htmlFor={`add-step-${task.id}`}>
            {lang === 'fa' ? 'افزودن مرحله کوچک' : 'Add a small step'}
          </label>
          <input
            id={`add-step-${task.id}`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
              if (e.key === 'Enter') {
                e.preventDefault(); // never submit an enclosing form (Edit task)
                add();
              }
            }}
            maxLength={TASK_LIMITS.subtaskTitleMax}
            placeholder={lang === 'fa' ? '+ افزودن مرحله کوچک' : '+ Add a small step'}
            disabled={m.add.isPending}
            className="border-line bg-field text-body text-ink placeholder:text-ink-subtle focus:border-focus focus:ring-focus rounded-control h-10 w-full border px-3 outline-none focus:ring-1"
          />
        </div>
      ) : null}
    </div>
  );
}
