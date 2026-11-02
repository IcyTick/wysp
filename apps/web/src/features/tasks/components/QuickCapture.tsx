import { useState, type FormEvent } from 'react';
import { TASK_LIMITS } from '@wysp/shared';
import { ApiError } from '@/shared/api/client';
import { Button, Card, Icon, useToast } from '@/shared/ui';
import { useCreateTask, useDeleteTask } from '../hooks/queries';

/** Inbox capture: a title (required) and a note (optional). The task lands in the Inbox via the real API. */
export function QuickCapture() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string>();
  const create = useCreateTask();
  const remove = useDeleteTask();
  const toast = useToast();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('Enter a title to capture this thought.');
    setError(undefined);
    create.mutate(
      { title: title.trim(), description: description.trim() || null },
      {
        onSuccess: (task) => {
          setTitle('');
          setDescription('');
          toast.show({
            title: 'Task added',
            description: `${task.title} · Inbox`,
            action: { label: 'Undo', onClick: () => remove.mutate(task.id) },
          });
        },
        onError: (err) =>
          setError(
            err instanceof ApiError
              ? (err.fieldMessage('title') ?? err.message)
              : 'Couldn’t save. Please try again.',
          ),
      },
    );
  };
  const clear = () => {
    setTitle('');
    setDescription('');
    setError(undefined);
  };

  return (
    <Card padding="lg" className="border-focus ring-focus ring-1" data-testid="quick-capture">
      <form onSubmit={submit} noValidate aria-label="Quick capture">
        <p className="text-caption text-link flex items-center gap-2 font-semibold uppercase tracking-[0.04em]">
          <Icon name="sparkles" size="sm" /> Quick capture
        </p>
        <label className="sr-only" htmlFor="qc-title">
          Task title
        </label>
        <input
          id="qc-title"
          value={title}
          maxLength={TASK_LIMITS.titleMax}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What’s on your mind?"
          aria-invalid={error ? true : undefined}
          className="text-heading text-ink placeholder:text-ink-subtle mt-4 w-full bg-transparent outline-none"
        />
        <label className="sr-only" htmlFor="qc-desc">
          Description (optional)
        </label>
        <input
          id="qc-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          className="text-body text-ink-muted placeholder:text-ink-subtle mt-3 w-full bg-transparent outline-none"
        />
        {error ? (
          <p className="text-caption text-danger mt-3 flex items-center gap-1.5" role="alert">
            <Icon name="error" size="sm" />
            {error}
          </p>
        ) : null}
        <div className="border-line mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-caption text-ink-subtle">Title required · Description optional</p>
          <div className="flex gap-3">
            <Button variant="ghost" onClick={clear}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              trailingIcon="enter"
              loading={create.isPending}
              data-testid="capture-submit"
            >
              Add task
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
}
