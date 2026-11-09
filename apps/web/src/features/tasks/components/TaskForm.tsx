import { useEffect, useMemo, useRef, useState, type FormEvent, type MutableRefObject } from 'react';
import { useBlocker } from 'react-router';
import {
  PRIORITY,
  TASK_LIMITS,
  TASK_STATUS,
  type CreateTaskInput,
  type Priority,
  type TaskDto,
  type TaskStatus,
} from '@wysp/shared';
import { ApiError } from '@/shared/api/client';
import { Alert, Button, Dialog, Select, TextArea, TextField } from '@/shared/ui';
import { useProjects, useTags } from '../hooks/queries';
import { PRIORITY_LABEL, TASK_STATUS_LABEL } from '../lib/display';
import { SubtaskList } from './SubtaskList';
import { TagInput } from './TagInput';

export interface TaskFormValues {
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  dueDate: string;
  dueTime: string;
  projectId: string;
  assigneeId: string;
  category: string;
  tags: string[];
}

export const emptyValues = (over: Partial<TaskFormValues> = {}): TaskFormValues => ({
  title: '',
  description: '',
  status: 'TODO',
  priority: 'MEDIUM',
  dueDate: '',
  dueTime: '',
  projectId: '',
  assigneeId: '',
  category: '',
  tags: [],
  ...over,
});
export const valuesFromTask = (t: TaskDto): TaskFormValues => ({
  title: t.title,
  description: t.description ?? '',
  status: t.status,
  priority: t.priority,
  dueDate: t.dueDate ?? '',
  dueTime: t.dueTime ?? '',
  projectId: t.projectId ?? '',
  assigneeId: t.assigneeId ?? '',
  category: t.category ?? '',
  tags: t.tags.map((x) => x.name),
});
export const toInput = (v: TaskFormValues): Omit<CreateTaskInput, 'groupId' | 'subtasks'> => ({
  title: v.title.trim(),
  description: v.description.trim() || null,
  status: v.status,
  priority: v.priority,
  dueDate: v.dueDate || null,
  dueTime: v.dueDate && v.dueTime ? v.dueTime : null,
  category: v.category.trim() || null,
  projectId: v.projectId || null,
  assigneeId: v.assigneeId || null,
  tags: v.tags,
});

type Errors = Partial<Record<keyof TaskFormValues | 'form', string>>;

function validate(v: TaskFormValues): Errors {
  const e: Errors = {};
  if (!v.title.trim()) e.title = 'Enter a task title before adding the task.';
  else if (v.title.trim().length > TASK_LIMITS.titleMax)
    e.title = `Use ${TASK_LIMITS.titleMax} characters or fewer.`;
  if (v.description.length > TASK_LIMITS.descriptionMax)
    e.description = 'That description is too long.';
  if (v.category.length > TASK_LIMITS.categoryMax)
    e.category = `Use ${TASK_LIMITS.categoryMax} characters or fewer.`;
  if (v.dueTime && !v.dueDate) e.dueTime = 'Add a due date to set a time.';
  return e;
}

interface Props {
  mode: 'add' | 'edit';
  initial: TaskFormValues;
  /** the persisted task when editing (enables the live subtask editor) */
  task?: TaskDto;
  submitting: boolean;
  /** save: resolves when persisted; reject with ApiError to show server field errors */
  onSubmit: (values: TaskFormValues) => Promise<(() => void) | void>;
  onCancel: () => void;
  onDelete?: () => void;
  serverError?: unknown;
  /** workspace the task belongs to (omit for the personal workspace) */
  bypassRef?: MutableRefObject<boolean>;
  groupId?: string;
  /** group members to offer as assignee (admins of a shared group only) */
  members?: { userId: string; name: string }[];
}

/**
 * ONE form for Add and Edit, desktop and mobile. Validates before sending, maps the API's field errors back onto
 * fields, and warns about unsaved changes (route change, refresh, Cancel).
 */
export function TaskForm({
  mode,
  initial,
  task,
  submitting,
  onSubmit,
  onCancel,
  onDelete,
  serverError,
  groupId,
  members,
  bypassRef,
}: Props) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(false);
  const savedRef = useRef(false); // read synchronously by the navigation blocker
  const [touched, setTouched] = useState(false);
  const projects = useProjects('ACTIVE', groupId).data ?? [];
  const archivedCurrent = task?.project?.status === 'ARCHIVED' ? task.project : null;
  const tagSuggestions = (useTags(groupId).data ?? []).map((t) => t.name);

  const dirty = useMemo(() => JSON.stringify(v) !== JSON.stringify(initial), [v, initial]);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      !savedRef.current &&
      !bypassRef?.current &&
      currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!dirty || saved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, saved]);

  const local = touched ? validate(v) : {};
  const api = serverError instanceof ApiError ? serverError : null;
  const err = (k: keyof TaskFormValues): string | undefined =>
    local[k] ?? api?.fieldMessage(k === 'tags' ? 'tags' : k);
  const up = <K extends keyof TaskFormValues>(k: K, val: TaskFormValues[K]) =>
    setV((p) => ({ ...p, [k]: val }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (Object.keys(validate(v)).length) return;
    try {
      const afterSave = await onSubmit(v);
      savedRef.current = true;
      setSaved(true);
      afterSave?.();
    } catch {
      /* the page surfaces `serverError`; the form stays as typed */
    }
  };

  const cancel = () => onCancel();
  const noFieldMatch = api && !api.details.length ? api.message : null;

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label={mode === 'add' ? 'Add task' : 'Edit task'}
      data-testid="task-form"
      className="flex flex-col gap-5"
    >
      {noFieldMatch ? (
        <Alert tone="error" title="Your changes weren’t saved">
          {noFieldMatch} Your edits are still here.
        </Alert>
      ) : null}
      <TextField
        label="Task title"
        required
        autoFocus={mode === 'add'}
        value={v.title}
        maxLength={TASK_LIMITS.titleMax + 20}
        onChange={(e) => up('title', e.target.value)}
        error={err('title')}
        helper="Required · 1–200 characters"
        placeholder="Task title"
      />
      <TextArea
        label="Description"
        value={v.description}
        onChange={(e) => up('description', e.target.value)}
        error={err('description')}
        placeholder="Add a short description"
      />

      <div className="grid gap-5 md:grid-cols-2">
        <Select
          label="Status"
          value={v.status}
          onChange={(e) => up('status', e.target.value as TaskStatus)}
          error={err('status')}
        >
          {TASK_STATUS.map((s) => (
            <option key={s} value={s}>
              {TASK_STATUS_LABEL[s]}
            </option>
          ))}
        </Select>
        <Select
          label="Priority"
          value={v.priority}
          onChange={(e) => up('priority', e.target.value as Priority)}
          error={err('priority')}
        >
          {PRIORITY.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABEL[p]}
            </option>
          ))}
        </Select>
        <TextField
          label="Due date"
          type="date"
          value={v.dueDate}
          onChange={(e) => up('dueDate', e.target.value)}
          error={err('dueDate')}
        />
        <TextField
          label="Due time"
          type="time"
          value={v.dueTime}
          onChange={(e) => up('dueTime', e.target.value)}
          error={err('dueTime')}
          helper={v.dueDate ? undefined : 'Pick a date first.'}
        />
        <Select
          label="Project"
          value={v.projectId}
          onChange={(e) => up('projectId', e.target.value)}
          error={err('projectId')}
        >
          <option value="">Inbox (no project)</option>
          {archivedCurrent ? (
            <option value={archivedCurrent.id}>{archivedCurrent.name} (archived)</option>
          ) : null}
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        {members ? (
          <Select
            label="Assignee"
            value={v.assigneeId}
            onChange={(e) => up('assigneeId', e.target.value)}
            error={err('assigneeId')}
            helper="Members can update the status of tasks assigned to them."
          >
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name}
              </option>
            ))}
          </Select>
        ) : null}
        <TextField
          label="Category"
          value={v.category}
          onChange={(e) => up('category', e.target.value)}
          error={err('category')}
          placeholder="e.g. Design exploration"
        />
      </div>
      <TagInput
        value={v.tags}
        onChange={(t) => up('tags', t)}
        suggestions={tagSuggestions}
        error={err('tags')}
      />

      {mode === 'edit' && task ? (
        <fieldset className="border-line rounded-card border p-4">
          <legend className="text-meta text-ink-muted px-1 font-medium">Subtasks</legend>
          <SubtaskList task={task} />
        </fieldset>
      ) : null}

      <div className="max-md:bg-bg max-md:border-line max-md:-mx-(--w-gutter) max-md:px-(--w-gutter) flex flex-col-reverse gap-3 max-md:sticky max-md:bottom-0 max-md:border-t max-md:py-3 md:flex-row md:items-center">
        <div className="flex gap-3 md:order-1 max-md:[&>*]:flex-1">
          <Button onClick={cancel} data-testid="form-cancel">
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={submitting} data-testid="form-submit">
            {submitting ? 'Saving…' : mode === 'add' ? 'Add task' : 'Save changes'}
          </Button>
        </div>
        {mode === 'edit' && onDelete ? (
          <Button
            variant="danger"
            leadingIcon="delete"
            className="md:order-2 md:ml-auto"
            onClick={onDelete}
          >
            Delete task
          </Button>
        ) : null}
      </div>
      <p className="text-caption text-ink-subtle">
        {mode === 'add'
          ? 'Changes are saved when you add the task.'
          : 'Changes are saved when you save. Cancel leaves your task unchanged.'}
      </p>

      <Dialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        icon="warning"
        tone="warning"
        title="Discard your changes?"
        description="Your changes haven’t been saved. Keep editing to avoid losing them."
        actions={
          <>
            <Button autoFocus onClick={() => blocker.reset?.()}>
              Keep editing
            </Button>
            <Button variant="danger" onClick={() => blocker.proceed?.()}>
              Discard changes
            </Button>
          </>
        }
      />
    </form>
  );
}
