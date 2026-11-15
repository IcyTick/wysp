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
import {
  addDays,
  addMonthsToDate,
  addWeeks,
  addYearsToDate,
  formatShort,
  fromISO,
  localToday,
} from '@/shared/lib/dates';
import {
  Alert,
  Button,
  Checkbox,
  DateField,
  Dialog,
  Icon,
  Select,
  TextArea,
  TextField,
  TimeField,
} from '@/shared/ui';
import { useProjects, useTags } from '../hooks/queries';
import { getPriorityLabel, getStatusLabel } from '../lib/display';
import { useT } from '@/shared/lib/i18n';
import { SubtaskList } from './SubtaskList';
import { TagInput } from './TagInput';

export type RepeatPeriod =
  'daily' | 'every_2_days' | 'weekly' | 'every_2_weeks' | 'monthly' | 'custom';

export type RepeatCustomUnit = 'day' | 'week' | 'month' | 'year';

export type RepeatRangePreset =
  '1_week' | '2_weeks' | '1_month' | '3_months' | '6_months' | '1_year' | 'custom_date';

export interface RepeatConfig {
  enabled: boolean;
  period: RepeatPeriod;
  customInterval: number;
  customUnit: RepeatCustomUnit;
  rangePreset: RepeatRangePreset;
  untilDate: string;
}

export function getDefaultTaskTitle(
  category?: string | null,
  tags?: string[] | null,
  repeatCount?: number,
  lang?: string,
): string {
  const cat = category?.trim();
  const firstTag = tags?.[0]?.trim() || '';
  let base = lang === 'fa' ? 'وظیفه' : 'Task';
  if (cat && firstTag) {
    base = lang === 'fa' ? `${cat} - ${firstTag}` : `${cat} - ${firstTag} Task`;
  } else if (cat) {
    base = lang === 'fa' ? `${cat}` : `${cat} Task`;
  } else if (firstTag) {
    base = lang === 'fa' ? `${firstTag}` : `${firstTag} Task`;
  }
  return repeatCount && repeatCount > 0 ? `${base} (${repeatCount})` : base;
}

export function formatRepeatedTitle(title: string, repeatCount: number): string {
  const clean = title
    .replace(/^\(\d+\)\s*/, '')
    .replace(/\s*\(\d+\)$/, '')
    .trim();
  return repeatCount > 0 ? `${clean} (${repeatCount})` : clean;
}

export function computeRangeUntil(baseDate: string, preset: RepeatRangePreset): string {
  switch (preset) {
    case '1_week':
      return addWeeks(baseDate, 1);
    case '2_weeks':
      return addWeeks(baseDate, 2);
    case '1_month':
      return addMonthsToDate(baseDate, 1);
    case '3_months':
      return addMonthsToDate(baseDate, 3);
    case '6_months':
      return addMonthsToDate(baseDate, 6);
    case '1_year':
      return addYearsToDate(baseDate, 1);
    default:
      return addMonthsToDate(baseDate, 1);
  }
}

export function getNextDate(
  iso: string,
  period: RepeatPeriod,
  customInterval = 1,
  customUnit: RepeatCustomUnit = 'day',
): string {
  if (period === 'daily') return addDays(iso, 1);
  if (period === 'every_2_days') return addDays(iso, 2);
  if (period === 'weekly') return addWeeks(iso, 1);
  if (period === 'every_2_weeks') return addWeeks(iso, 2);
  if (period === 'monthly') return addMonthsToDate(iso, 1);
  if (period === 'custom') {
    const n = Math.max(1, customInterval);
    if (customUnit === 'day') return addDays(iso, n);
    if (customUnit === 'week') return addWeeks(iso, n);
    if (customUnit === 'month') return addMonthsToDate(iso, n);
    if (customUnit === 'year') return addYearsToDate(iso, n);
  }
  return addDays(iso, 1);
}

export function generateRepeatingInstances(
  v: TaskFormValues,
  cfg: RepeatConfig,
  lang?: string,
): TaskFormValues[] {
  if (!cfg.enabled) return [v];

  const baseTitle = v.title.trim() || getDefaultTaskTitle(v.category, v.tags, 0, lang);
  const baseStart = v.startDate;
  const baseDue = v.dueDate || (baseStart ? baseStart : localToday());
  const until = cfg.untilDate || addMonthsToDate(baseDue, 1);
  const today = localToday();

  let durationDays: number | null = null;
  if (baseStart && baseDue) {
    const s = fromISO(baseStart).getTime();
    const d = fromISO(baseDue).getTime();
    durationDays = Math.max(0, Math.round((d - s) / 86_400_000));
  }

  const instances: TaskFormValues[] = [];
  let currDue = baseDue;
  let index = 1;
  const maxInstances = 365;

  while (currDue <= until && instances.length < maxInstances) {
    let currStart = '';
    if (baseStart) {
      if (durationDays !== null) {
        currStart = addDays(currDue, -durationDays);
      } else {
        currStart = currDue;
      }
    }

    let instStatus = v.status;
    if (currStart && currDue) {
      if (currStart <= today && today <= currDue) {
        instStatus = 'IN_PROGRESS';
      } else {
        instStatus = v.status === 'IN_PROGRESS' ? 'TODO' : v.status;
      }
    }

    const titleWithNumber = index === 1 ? baseTitle : formatRepeatedTitle(baseTitle, index - 1);

    instances.push({
      ...v,
      title: titleWithNumber,
      startDate: currStart,
      dueDate: currDue,
      status: instStatus,
    });

    index++;
    const nextDue = getNextDate(currDue, cfg.period, cfg.customInterval, cfg.customUnit);
    if (nextDue <= currDue) break;
    currDue = nextDue;
  }

  return instances;
}

export interface TaskFormValues {
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  startDate: string;
  startTime: string;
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
  startDate: '',
  startTime: '',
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
  startDate: t.startDate ?? '',
  startTime: t.startTime ?? '',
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
  startDate: v.startDate || null,
  startTime: v.startDate && v.startTime ? v.startTime : null,
  dueDate: v.dueDate || null,
  dueTime: v.dueDate && v.dueTime ? v.dueTime : null,
  category: v.category.trim() || null,
  projectId: v.projectId || null,
  assigneeId: v.assigneeId || null,
  tags: v.tags,
});

type Errors = Partial<Record<keyof TaskFormValues | 'form', string>>;

function validate(v: TaskFormValues, mode: 'add' | 'edit', lang: string): Errors {
  const e: Errors = {};
  const trimmed = v.title.trim();
  if (mode === 'edit' && !trimmed) {
    e.title =
      lang === 'fa'
        ? 'پیش از ذخیره تغییرات، عنوان وظیفه را وارد کنید.'
        : 'Enter a task title before saving changes.';
  } else if (trimmed) {
    if (!/[\p{L}\p{N}]/u.test(trimmed)) {
      e.title =
        lang === 'fa'
          ? 'عنوان وظیفه باید شامل حروف یا اعداد باشد، نه فقط نمادها.'
          : 'Task title must contain letters or numbers, not only symbols.';
    } else if (trimmed.length > TASK_LIMITS.titleMax) {
      e.title =
        lang === 'fa'
          ? `${TASK_LIMITS.titleMax} نویسه یا کمتر وارد کنید.`
          : `Use ${TASK_LIMITS.titleMax} characters or fewer.`;
    }
  }
  if (v.description.length > TASK_LIMITS.descriptionMax)
    e.description =
      lang === 'fa' ? 'این توضیحات بیش از حد طولانی است.' : 'That description is too long.';
  if (v.category.length > TASK_LIMITS.categoryMax)
    e.category =
      lang === 'fa'
        ? `${TASK_LIMITS.categoryMax} نویسه یا کمتر وارد کنید.`
        : `Use ${TASK_LIMITS.categoryMax} characters or fewer.`;
  if (v.startTime && !v.startDate)
    e.startTime =
      lang === 'fa'
        ? 'برای تعیین ساعت، ابتدا تاریخ شروع را انتخاب کنید.'
        : 'Add a start date to set a time.';
  if (v.dueTime && !v.dueDate)
    e.dueTime =
      lang === 'fa'
        ? 'برای تعیین ساعت، ابتدا تاریخ سررسید را انتخاب کنید.'
        : 'Add a due date to set a time.';
  if (v.startDate && !v.dueDate) {
    e.dueDate =
      lang === 'fa'
        ? 'هنگام تعیین تاریخ شروع، تاریخ سررسید نیز لازم است.'
        : 'Add a due date when a start date is set.';
  }
  if (v.startDate && v.dueDate && v.startDate > v.dueDate) {
    e.dueDate =
      lang === 'fa'
        ? 'تاریخ سررسید نمی‌تواند قبل از تاریخ شروع باشد.'
        : 'Due date cannot be earlier than start date.';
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
        ? 'ساعت سررسید نمی‌تواند قبل از ساعت شروع باشد.'
        : 'Due time cannot be earlier than start time.';
  }
  return e;
}

interface Props {
  mode: 'add' | 'edit';
  initial: TaskFormValues;
  /** the persisted task when editing (enables the live subtask editor) */
  task?: TaskDto;
  submitting: boolean;
  /** save: resolves when persisted; reject with ApiError to show server field errors */
  onSubmit: (values: TaskFormValues, repeatConfig?: RepeatConfig) => Promise<(() => void) | void>;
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
  const savedRef = useRef(false); // read synchronously by the navigation blocker
  const [touched, setTouched] = useState(false);
  const projects = useProjects('ACTIVE', groupId).data ?? [];
  const archivedCurrent = task?.project?.status === 'ARCHIVED' ? task.project : null;
  const tagSuggestions = (useTags(groupId).data ?? []).map((t) => t.name);

  // Repeating task state for mode === 'add'
  const [repeat, setRepeat] = useState<RepeatConfig>(() => {
    const base = initial.dueDate || initial.startDate || localToday();
    return {
      enabled: false,
      period: 'daily',
      customInterval: 1,
      customUnit: 'day',
      rangePreset: '1_month',
      untilDate: computeRangeUntil(base, '1_month'),
    };
  });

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

  const local = touched ? validate(v, mode, lang) : {};
  const api = serverError instanceof ApiError ? serverError : null;
  const err = (k: keyof TaskFormValues): string | undefined =>
    local[k] ?? api?.fieldMessage(k === 'tags' ? 'tags' : k);
  const up = <K extends keyof TaskFormValues>(k: K, val: TaskFormValues[K]) =>
    setV((p) => ({ ...p, [k]: val }));

  const suggestedTitle = useMemo(
    () => getDefaultTaskTitle(v.category, v.tags, 0, lang),
    [v.category, v.tags, lang],
  );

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

    if (repeat.enabled && repeat.rangePreset !== 'custom_date') {
      const base = iso || v.startDate || localToday();
      setRepeat((rp) => ({ ...rp, untilDate: computeRangeUntil(base, rp.rangePreset) }));
    }
  };

  const repeatInstances = useMemo(() => {
    if (!repeat.enabled) return [];
    return generateRepeatingInstances(v, repeat, lang);
  }, [repeat, v, lang]);

  const repeatSummary = useMemo(() => {
    if (!repeat.enabled) return null;
    const count = repeatInstances.length;
    if (count === 0)
      return lang === 'fa'
        ? 'هیچ موردی برای این بازه ایجاد نشد.'
        : 'No occurrences generated for this range.';
    const first = repeatInstances[0]?.dueDate;
    const last = repeatInstances[count - 1]?.dueDate;
    const pattern =
      count > 1
        ? lang === 'fa'
          ? `با شماره‌گذاری تکرارها از (۱) تا (${count - 1})`
          : `with repetitions numbered from (1) to (${count - 1})`
        : '';
    return lang === 'fa'
      ? `${count} وظیفه ایجاد خواهد شد (${first ? formatShort(first, lang) : ''} تا ${last ? formatShort(last, lang) : ''})${pattern ? `، ${pattern}` : ''}.`
      : `Will create ${count} tasks (${first ? formatShort(first) : ''} to ${last ? formatShort(last) : ''})${pattern ? `, ${pattern}` : ''}.`;
  }, [repeat.enabled, repeatInstances, lang]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);

    let submitValues = v;
    if (!v.title.trim() && mode === 'add') {
      submitValues = { ...v, title: suggestedTitle };
      setV(submitValues);
    }

    if (Object.keys(validate(submitValues, mode, lang)).length) return;
    try {
      const afterSave = await onSubmit(submitValues, repeat.enabled ? repeat : undefined);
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
      aria-label={mode === 'add' ? (lang === 'fa' ? 'افزودن وظیفه' : 'Add task') : lang === 'fa' ? 'ویرایش وظیفه' : 'Edit task'}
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
      <div>
        <TextField
          label={lang === 'fa' ? 'عنوان وظیفه' : 'Task title'}
          autoFocus={mode === 'add'}
          value={v.title}
          maxLength={TASK_LIMITS.titleMax + 20}
          onChange={(e) => up('title', e.target.value)}
          error={err('title')}
          helper={
            !v.title.trim() && mode === 'add'
              ? lang === 'fa'
                ? `برای پیش‌فرض خالی بگذارید: «${suggestedTitle}»`
                : `Leave empty for default: "${suggestedTitle}"`
              : lang === 'fa'
                ? '۱ تا ۲۰۰ نویسه · باید شامل حروف یا اعداد باشد'
                : '1–200 characters · Must contain letters or numbers'
          }
          placeholder={suggestedTitle}
        />
        {!v.title.trim() && mode === 'add' ? (
          <button
            type="button"
            onClick={() => up('title', suggestedTitle)}
            className="text-caption text-link mt-1.5 inline-flex items-center gap-1 font-medium hover:underline"
          >
            <span>{lang === 'fa' ? 'درج عنوان پیش‌فرض: ' : 'Auto-fill default: '}</span>
            <span className="font-semibold">{suggestedTitle}</span>
          </button>
        ) : null}
      </div>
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
          label={lang === 'fa' ? 'تاریخ سررسید' : 'Due date'}
          name="dueDate"
          value={v.dueDate}
          onChange={handleDueDateChange}
          error={err('dueDate')}
        />
        <TimeField
          label={lang === 'fa' ? 'ساعت سررسید' : 'Due time'}
          name="dueTime"
          value={v.dueTime}
          onChange={(hhmm) => up('dueTime', hhmm)}
          error={err('dueTime')}
          disabled={!v.dueDate}
          helper={
            v.dueDate
              ? undefined
              : lang === 'fa'
                ? 'ابتدا تاریخ سررسید را انتخاب کنید.'
                : 'Pick a due date first.'
          }
        />
        <Select
          label={lang === 'fa' ? 'پروژه' : 'Project'}
          value={v.projectId}
          onChange={(e) => up('projectId', e.target.value)}
          error={err('projectId')}
        >
          <option value="">{lang === 'fa' ? 'صندوق ورودی (بدون پروژه)' : 'Inbox (no project)'}</option>
          {archivedCurrent ? (
            <option value={archivedCurrent.id}>
              {archivedCurrent.name} {lang === 'fa' ? '(آرشیو شده)' : '(archived)'}
            </option>
          ) : null}
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        {members ? (
          <Select
            label={lang === 'fa' ? 'مسئول' : 'Assignee'}
            value={v.assigneeId}
            onChange={(e) => up('assigneeId', e.target.value)}
            error={err('assigneeId')}
            helper={
              lang === 'fa'
                ? 'اعضا می‌توانند وضعیت وظایف محول‌شده به خود را تغییر دهند.'
                : 'Members can update the status of tasks assigned to them.'
            }
          >
            <option value="">{lang === 'fa' ? 'تعیین‌نشده' : 'Unassigned'}</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name}
              </option>
            ))}
          </Select>
        ) : null}
        <TextField
          label={lang === 'fa' ? 'دسته‌بندی' : 'Category'}
          value={v.category}
          onChange={(e) => up('category', e.target.value)}
          error={err('category')}
          placeholder={lang === 'fa' ? 'مثلاً بررسی طراحی' : 'e.g. Design exploration'}
        />
      </div>
      <TagInput
        value={v.tags}
        onChange={(t) => up('tags', t)}
        suggestions={tagSuggestions}
        error={err('tags')}
      />

      {mode === 'add' ? (
        <fieldset className="border-line rounded-card bg-surface/50 border p-4">
          <legend className="text-meta text-ink-muted px-1 font-medium">
            {lang === 'fa' ? 'وظیفه تکرارشونده' : 'Repeating task'}
          </legend>
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <Checkbox
                checked={repeat.enabled}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setRepeat((prev) => {
                    const next = { ...prev, enabled: checked };
                    if (checked && !v.dueDate && !v.startDate) {
                      setV((pv) => ({ ...pv, dueDate: localToday() }));
                    }
                    if (checked && !prev.untilDate) {
                      const base = v.dueDate || v.startDate || localToday();
                      next.untilDate = computeRangeUntil(base, prev.rangePreset);
                    }
                    return next;
                  });
                }}
                label={
                  lang === 'fa'
                    ? 'تکرار این وظیفه در یک سری دوره‌ای'
                    : 'Repeat this task in a recurring series'
                }
              />
            </div>
            {repeat.enabled ? (
              <div className="border-line flex flex-col gap-4 border-t pt-3">
                <div className="grid gap-4 md:grid-cols-2">
                  <Select
                    label={lang === 'fa' ? 'دوره تکرار' : 'Repeat period'}
                    value={repeat.period}
                    onChange={(e) =>
                      setRepeat((p) => ({ ...p, period: e.target.value as RepeatPeriod }))
                    }
                  >
                    <option value="daily">{lang === 'fa' ? 'روزانه (هر روز)' : 'Daily (every day)'}</option>
                    <option value="every_2_days">{lang === 'fa' ? 'هر ۲ روز' : 'Every 2 days'}</option>
                    <option value="weekly">{lang === 'fa' ? 'هفتگی (هر ۷ روز)' : 'Weekly (every 7 days)'}</option>
                    <option value="every_2_weeks">{lang === 'fa' ? 'هر ۲ هفته (۱۴ روز)' : 'Every 2 weeks (14 days)'}</option>
                    <option value="monthly">{lang === 'fa' ? 'ماهانه' : 'Monthly'}</option>
                    <option value="custom">{lang === 'fa' ? 'بازه سفارشی…' : 'Custom interval…'}</option>
                  </Select>
                  {repeat.period === 'custom' ? (
                    <div className="flex gap-2">
                      <div className="w-1/3">
                        <TextField
                          label={lang === 'fa' ? 'هر' : 'Every'}
                          type="number"
                          min={1}
                          max={365}
                          value={String(repeat.customInterval)}
                          onChange={(e) =>
                            setRepeat((p) => ({
                              ...p,
                              customInterval: Math.max(1, parseInt(e.target.value, 10) || 1),
                            }))
                          }
                        />
                      </div>
                      <div className="flex-1">
                        <Select
                          label={lang === 'fa' ? 'واحد' : 'Unit'}
                          value={repeat.customUnit}
                          onChange={(e) =>
                            setRepeat((p) => ({
                              ...p,
                              customUnit: e.target.value as RepeatCustomUnit,
                            }))
                          }
                        >
                          <option value="day">{lang === 'fa' ? 'روز' : 'Day(s)'}</option>
                          <option value="week">{lang === 'fa' ? 'هفته' : 'Week(s)'}</option>
                          <option value="month">{lang === 'fa' ? 'ماه' : 'Month(s)'}</option>
                          <option value="year">{lang === 'fa' ? 'سال' : 'Year(s)'}</option>
                        </Select>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Select
                    label={lang === 'fa' ? 'بازه تکرار' : 'Repeating range'}
                    value={repeat.rangePreset}
                    onChange={(e) => {
                      const preset = e.target.value as RepeatRangePreset;
                      const base = v.dueDate || v.startDate || localToday();
                      setRepeat((p) => ({
                        ...p,
                        rangePreset: preset,
                        untilDate:
                          preset === 'custom_date' ? p.untilDate : computeRangeUntil(base, preset),
                      }));
                    }}
                  >
                    <option value="1_week">{lang === 'fa' ? 'به مدت ۱ هفته' : 'For 1 week'}</option>
                    <option value="2_weeks">{lang === 'fa' ? 'به مدت ۲ هفته' : 'For 2 weeks'}</option>
                    <option value="1_month">{lang === 'fa' ? 'به مدت ۱ ماه' : 'For 1 month'}</option>
                    <option value="3_months">{lang === 'fa' ? 'به مدت ۳ ماه' : 'For 3 months'}</option>
                    <option value="6_months">{lang === 'fa' ? 'به مدت ۶ ماه' : 'For 6 months'}</option>
                    <option value="1_year">{lang === 'fa' ? 'به مدت ۱ سال' : 'For 1 year'}</option>
                    <option value="custom_date">{lang === 'fa' ? 'تا تاریخ مشخص…' : 'Until specific date…'}</option>
                  </Select>
                  <DateField
                    label={lang === 'fa' ? 'تکرار تا تاریخ' : 'Repeat until'}
                    value={repeat.untilDate}
                    onChange={(iso) =>
                      setRepeat((p) => ({ ...p, rangePreset: 'custom_date', untilDate: iso }))
                    }
                  />
                </div>

                {repeatSummary ? (
                  <div className="bg-surface-raised border-line text-meta text-ink rounded-card flex items-center gap-2 border px-3 py-2">
                    <Icon name="check" size="sm" className="text-primary shrink-0" />
                    <span>{repeatSummary}</span>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </fieldset>
      ) : null}

      {mode === 'edit' && task ? (
        <fieldset className="border-line rounded-card border p-4">
          <legend className="text-meta text-ink-muted px-1 font-medium">
            {lang === 'fa' ? 'مراحل کوچک (زیروظیفه)' : 'Subtasks'}
          </legend>
          <SubtaskList task={task} />
        </fieldset>
      ) : null}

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
