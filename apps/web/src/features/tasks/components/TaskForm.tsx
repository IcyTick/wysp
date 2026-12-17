import { useEffect, useMemo, useRef, useState, type FormEvent, type MutableRefObject } from 'react';
import { useBlocker } from 'react-router';
import {
  PRIORITY,
  TASK_LIMITS,
  TASK_STATUS,
  checkTaskTitle,
  type CreateTaskInput,
  type Priority,
  type TaskDto,
  type TaskStatus,
} from '@wysp/shared';
import { ApiError } from '@/shared/api/client';
import { localToday } from '@/shared/lib/dates';
import {
  Alert,
  Button,
  DateField,
  Dialog,
  Select,
  TextArea,
  TextField,
  TimeField,
} from '@/shared/ui';
import { getPriorityLabel, getStatusLabel } from '../lib/display';
import { useT } from '@/shared/lib/i18n';

export interface TaskFormValues {
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  startDate: string;
  startTime: string;
  dueDate: string;
  dueTime: string;
}

export const emptyValues = (over: Partial<TaskFormValues> = {}): TaskFormValues => ({
  title: '',
  description: '',
  status: 'TODO',
  priority: 'MEDIUM',
  startDate: '',
  startTime: '',
  dueDate: '',
  dueTime: '',
  ...over,
});

export const valuesFromTask = (t: TaskDto): TaskFormValues => ({
  title: t.title,
  description: t.description ?? '',
  status: t.status,
  priority: t.priority,
  startDate: t.startDate ?? '',
  startTime: t.startTime ?? '',
  dueDate: t.dueDate ?? '',
  dueTime: t.dueTime ?? '',
});

export const toInput = (v: TaskFormValues): Omit<CreateTaskInput, 'groupId' | 'subtasks'> => ({
  title: v.title.trim(),
  description: v.description.trim() || null,
  status: v.status,
  priority: v.priority,
  startDate: v.startDate || null,
  startTime: v.startDate && v.startTime ? v.startTime : null,
  dueDate: v.dueDate || null,
  dueTime: v.dueDate && v.dueTime ? v.dueTime : null,
});

type Errors = Partial<Record<keyof TaskFormValues | 'form', string>>;

function validate(v: TaskFormValues, lang: string): Errors {
  const e: Errors = {};
  const titleCheck = checkTaskTitle(v.title);
  if (!titleCheck.valid) {
    if (titleCheck.error === 'empty') {
      e.title =
        lang === 'fa'
          ? 'عنوان وظیفه را وارد کنید.'
          : 'Enter a task title.';
    } else if (titleCheck.error === 'symbols_only') {
      e.title =
        lang === 'fa'
          ? 'عنوان وظیفه باید شامل حروف یا اعداد باشد، نه فقط نمادها.'
          : 'Task title must contain letters or numbers, not only symbols.';
    } else if (titleCheck.error === 'too_long') {
      e.title =
        lang === 'fa'
          ? `${TASK_LIMITS.titleMax} نویسه یا کمتر وارد کنید.`
          : `Use ${TASK_LIMITS.titleMax} characters or fewer.`;
    }
  }
  if (v.description.length > TASK_LIMITS.descriptionMax) {
    e.description =
      lang === 'fa' ? 'این توضیحات بیش از حد طولانی است.' : 'That description is too long.';
  }
  if (v.startTime && !v.startDate) {
    e.startTime =
      lang === 'fa'
        ? 'برای تعیین ساعت، ابتدا تاریخ شروع را انتخاب کنید.'
        : 'Add a start date to set a time.';
  }
  if (v.dueTime && !v.dueDate) {
    e.dueTime =
      lang === 'fa'
        ? 'برای تعیین ساعت، ابتدا تاریخ پایان را انتخاب کنید.'
        : 'Add an end date to set a time.';
  }
  if (v.startDate && !v.dueDate) {
    e.dueDate =
      lang === 'fa'
        ? 'هنگام تعیین تاریخ شروع، تاریخ پایان نیز لازم است.'
        : 'Add an end date when a start date is set.';
  }
  if (v.startDate && v.dueDate && v.startDate > v.dueDate) {
    e.dueDate =
      lang === 'fa'
        ? 'تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.'
        : 'End date cannot be earlier than start date.';
  }
  if (
    v.startDate &&
    v.dueDate &&
    v.startDate === v.dueDate &&
    v.startTime &&
    v.dueTime &&
    v.startTime > v.dueTime
  ) {
    e.dueTime =
      lang === 'fa'
        ? 'ساعت پایان نمی‌تواند قبل از ساعت شروع باشد.'
        : 'End time cannot be earlier than start time.';
  }
  return e;
}

interface Props {
  mode: 'add' | 'edit';
  initial: TaskFormValues;
  submitting: boolean;
  onSubmit: (values: TaskFormValues) => Promise<(() => void) | void>;
  onCancel: () => void;
  onDelete?: () => void;
  serverError?: unknown;
  bypassRef?: MutableRefObject<boolean>;
}

/**
 * Task form for v0.2: title, description, status, priority, and start-end date-time.
 */
export function TaskForm({
  mode,
  initial,
  submitting,
  onSubmit,
  onCancel,
  onDelete,
  serverError,
  bypassRef,
}: Props) {
  const { t, lang } = useT();
  const [v, setV] = useState(() => {
    const today = localToday();
    const isBetween =
      initial.startDate &&
      initial.dueDate &&
      initial.startDate <= today &&
      today <= initial.dueDate;
    if (isBetween && initial.status === 'TODO' && mode === 'add') {
      return { ...initial, status: 'IN_PROGRESS' as TaskStatus };
    }
    return initial;
  });

  const [statusTouched, setStatusTouched] = useState(mode === 'edit');
  const [saved, setSaved] = useState(false);
  const savedRef = useRef(false);
  const [touched, setTouched] = useState(false);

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

  const local = touched ? validate(v, lang) : {};
  const api = serverError instanceof ApiError ? serverError : null;
  const err = (k: keyof TaskFormValues): string | undefined => local[k] ?? api?.fieldMessage(k);
  const up = <K extends keyof TaskFormValues>(k: K, val: TaskFormValues[K]) =>
    setV((p) => ({ ...p, [k]: val }));

  const handleStartDateChange = (iso: string) => {
    const nextStart = iso;
    const nextStartTime = iso ? v.startTime : '';
    const nextDue = v.dueDate || (iso ? iso : '');
    const today = localToday();
    const isBetween = nextStart && nextDue && nextStart <= today && today <= nextDue;

    setV((p) => {
      let nextStatus = p.status;
      if (!statusTouched) {
        if (isBetween) {
          nextStatus = 'IN_PROGRESS';
        } else if (p.status === 'IN_PROGRESS' && mode === 'add') {
          nextStatus = 'TODO';
        }
      }
      return {
        ...p,
        startDate: nextStart,
        startTime: nextStartTime,
        dueDate: nextDue,
        status: nextStatus,
      };
    });
  };

  const handleDueDateChange = (iso: string) => {
    const nextDue = iso;
    const nextDueTime = iso ? v.dueTime : '';
    const today = localToday();
    const isBetween = v.startDate && nextDue && v.startDate <= today && today <= nextDue;

    setV((p) => {
      let nextStatus = p.status;
      if (!statusTouched) {
        if (isBetween) {
          nextStatus = 'IN_PROGRESS';
        } else if (p.status === 'IN_PROGRESS' && mode === 'add') {
          nextStatus = 'TODO';
        }
      }
      return {
        ...p,
        dueDate: nextDue,
        dueTime: nextDueTime,
        status: nextStatus,
      };
    });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);

    if (Object.keys(validate(v, lang)).length) return;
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
      aria-label={
        mode === 'add'
          ? lang === 'fa'
            ? 'افزودن وظیفه'
            : 'Add task'
          : lang === 'fa'
            ? 'ویرایش وظیفه'
            : 'Edit task'
      }
      data-testid="task-form"
      className="flex flex-col gap-5"
    >
      {noFieldMatch ? (
        <Alert
          tone="error"
          title={lang === 'fa' ? 'تغییرات شما ذخیره نشد' : 'Your changes weren’t saved'}
        >
          {noFieldMatch} {lang === 'fa' ? 'ویرایش‌های شما هنوز اینجا هستند.' : 'Your edits are still here.'}
        </Alert>
      ) : null}

      <TextField
        label={lang === 'fa' ? 'عنوان وظیفه' : 'Task title'}
        autoFocus={mode === 'add'}
        value={v.title}
        maxLength={TASK_LIMITS.titleMax + 20}
        onChange={(e) => up('title', e.target.value)}
        error={err('title')}
        helper={
          lang === 'fa'
            ? '۱ تا ۲۰۰ نویسه · باید شامل حروف یا اعداد باشد'
            : '1–200 characters · Must contain letters or numbers'
        }
        placeholder={lang === 'fa' ? 'عنوان وظیفه را وارد کنید' : 'Enter a task title'}
      />

      <TextArea
        label={lang === 'fa' ? 'توضیحات' : 'Description'}
        value={v.description}
        onChange={(e) => up('description', e.target.value)}
        error={err('description')}
        placeholder={lang === 'fa' ? 'افزودن توضیحات کوتاه' : 'Add a short description'}
      />

      <div className="grid gap-5 md:grid-cols-2">
        <Select
          label={lang === 'fa' ? 'وضعیت' : 'Status'}
          value={v.status}
          onChange={(e) => {
            setStatusTouched(true);
            up('status', e.target.value as TaskStatus);
          }}
          error={err('status')}
        >
          {TASK_STATUS.map((s) => (
            <option key={s} value={s}>
              {getStatusLabel(s, lang)}
            </option>
          ))}
        </Select>
        <Select
          label={lang === 'fa' ? 'اولویت' : 'Priority'}
          value={v.priority}
          onChange={(e) => up('priority', e.target.value as Priority)}
          error={err('priority')}
        >
          {PRIORITY.map((p) => (
            <option key={p} value={p}>
              {getPriorityLabel(p, lang)}
            </option>
          ))}
        </Select>

        <DateField
          label={lang === 'fa' ? 'تاریخ شروع' : 'Start date'}
          name="startDate"
          value={v.startDate}
          onChange={handleStartDateChange}
          error={err('startDate')}
        />
        <TimeField
          label={lang === 'fa' ? 'ساعت شروع' : 'Start time'}
          name="startTime"
          value={v.startTime}
          onChange={(hhmm) => up('startTime', hhmm)}
          error={err('startTime')}
          disabled={!v.startDate}
          helper={
            v.startDate
              ? undefined
              : lang === 'fa'
                ? 'ابتدا تاریخ شروع را انتخاب کنید.'
                : 'Pick a start date first.'
          }
        />

        <DateField
          label={lang === 'fa' ? 'تاریخ پایان' : 'End date'}
          name="dueDate"
          value={v.dueDate}
          onChange={handleDueDateChange}
          error={err('dueDate')}
        />
        <TimeField
          label={lang === 'fa' ? 'ساعت پایان' : 'End time'}
          name="dueTime"
          value={v.dueTime}
          onChange={(hhmm) => up('dueTime', hhmm)}
          error={err('dueTime')}
          disabled={!v.dueDate}
          helper={
            v.dueDate
              ? undefined
              : lang === 'fa'
                ? 'ابتدا تاریخ پایان را انتخاب کنید.'
                : 'Pick an end date first.'
          }
        />
      </div>

      <div className="max-md:bg-bg max-md:border-line max-md:-mx-(--w-gutter) max-md:px-(--w-gutter) flex flex-col-reverse gap-3 max-md:sticky max-md:bottom-0 max-md:border-t max-md:py-3 md:flex-row md:items-center">
        <div className="flex gap-3 md:order-1 max-md:[&>*]:flex-1">
          <Button onClick={cancel} data-testid="form-cancel">
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={submitting} data-testid="form-submit">
            {submitting
              ? lang === 'fa'
                ? 'در حال ذخیره…'
                : 'Saving…'
              : mode === 'add'
                ? lang === 'fa'
                  ? 'افزودن وظیفه'
                  : 'Add task'
                : lang === 'fa'
                  ? 'ذخیره تغییرات'
                  : 'Save changes'}
          </Button>
        </div>
        {mode === 'edit' && onDelete ? (
          <Button
            variant="danger"
            leadingIcon="delete"
            className="md:order-2 md:ml-auto rtl:md:ml-0 rtl:md:mr-auto"
            onClick={onDelete}
          >
            {lang === 'fa' ? 'حذف وظیفه' : 'Delete task'}
          </Button>
        ) : null}
      </div>
      <p className="text-caption text-ink-subtle">
        {mode === 'add'
          ? lang === 'fa'
            ? 'تغییرات با افزودن وظیفه ذخیره می‌شوند.'
            : 'Changes are saved when you add the task.'
          : lang === 'fa'
            ? 'تغییرات با ذخیره کردن اعمال می‌شوند. دکمه لغو وظیفه را بدون تغییر حفظ می‌کند.'
            : 'Changes are saved when you save. Cancel leaves your task unchanged.'}
      </p>

      <Dialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        icon="warning"
        tone="warning"
        title={lang === 'fa' ? 'صرف‌نظر از تغییرات؟' : 'Discard your changes?'}
        description={
          lang === 'fa'
            ? 'تغییرات شما ذخیره نشده‌اند. برای جلوگیری از دست رفتن آن‌ها، به ویرایش ادامه دهید.'
            : 'Your changes haven’t been saved. Keep editing to avoid losing them.'
        }
        actions={
          <>
            <Button autoFocus onClick={() => blocker.reset?.()}>
              {lang === 'fa' ? 'ادامه ویرایش' : 'Keep editing'}
            </Button>
            <Button variant="danger" onClick={() => blocker.proceed?.()}>
              {lang === 'fa' ? 'صرف‌نظر از تغییرات' : 'Discard changes'}
            </Button>
          </>
        }
      />
    </form>
  );
}
