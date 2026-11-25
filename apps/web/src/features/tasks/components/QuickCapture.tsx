import { useState, type FormEvent } from 'react';
import { TASK_LIMITS } from '@wysp/shared';
import { ApiError } from '@/shared/api/client';
import { Button, Card, Icon, useToast } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
import { useCreateTask, useDeleteTask } from '../hooks/queries';

/** Inbox capture: a title (required) and a note (optional). The task lands in the Inbox via the real API. */
export function QuickCapture() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string>();
  const { t, language } = useT();
  const create = useCreateTask();
  const remove = useDeleteTask();
  const toast = useToast();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim())
      return setError(language === 'fa' ? 'برای ثبت این فکر عنوانی وارد کنید.' : 'Enter a title to capture this thought.');
    setError(undefined);
    create.mutate(
      { title: title.trim(), description: description.trim() || null },
      {
        onSuccess: (task) => {
          setTitle('');
          setDescription('');
          toast.show({
            title: language === 'fa' ? 'وظیفه افزوده شد' : 'Task added',
            description: `${task.title} · ${t('inbox', 'Inbox')}`,
            action: { label: language === 'fa' ? 'واگرد' : 'Undo', onClick: () => remove.mutate(task.id) },
          });
        },
        onError: (err) =>
          setError(
            err instanceof ApiError
              ? (err.fieldMessage('title') ?? err.message)
              : language === 'fa'
                ? 'امکان ذخیره وجود نداشت. لطفاً دوباره امتحان کنید.'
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
          <Icon name="sparkles" size="sm" /> {language === 'fa' ? 'ثبت سریع' : 'Quick capture'}
        </p>
        <label className="sr-only" htmlFor="qc-title">
          {language === 'fa' ? 'عنوان وظیفه' : 'Task title'}
        </label>
        <input
          id="qc-title"
          value={title}
          maxLength={TASK_LIMITS.titleMax}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={language === 'fa' ? 'به چه چیزی فکر می‌کنید؟' : 'What’s on your mind?'}
          aria-invalid={error ? true : undefined}
          className="text-heading text-ink placeholder:text-ink-subtle mt-4 w-full bg-transparent outline-none"
        />
        <label className="sr-only" htmlFor="qc-desc">
          {language === 'fa' ? 'توضیحات (اختیاری)' : 'Description (optional)'}
        </label>
        <input
          id="qc-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={language === 'fa' ? 'توضیحات (اختیاری)' : 'Description (optional)'}
          className="text-body text-ink-muted placeholder:text-ink-subtle mt-3 w-full bg-transparent outline-none"
        />
        {error ? (
          <p className="text-caption text-danger mt-3 flex items-center gap-1.5" role="alert">
            <Icon name="error" size="sm" />
            {error}
          </p>
        ) : null}
        <div className="border-line mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-caption text-ink-subtle">
            {language === 'fa' ? 'عنوان الزامی · توضیحات اختیاری' : 'Title required · Description optional'}
          </p>
          <div className="flex gap-3">
            <Button variant="ghost" onClick={clear}>
              {t('cancel', 'Cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              trailingIcon="enter"
              loading={create.isPending}
              data-testid="capture-submit"
            >
              {t('addTask', 'Add task')}
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
}
