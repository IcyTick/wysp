import { useMemo, useState, type FormEvent, type MutableRefObject } from 'react';
import { PROJECT_LIMITS, type ProjectDetailDto, type ProjectStatus } from '@wysp/shared';
import { ApiError } from '@/shared/api/client';
import { FormActions } from '@/layouts';
import { useUnsavedGuard } from '@/shared/hooks/useUnsavedGuard';
import { useT } from '@/shared/lib/i18n';
import { Alert, Button, Card, Select, TextArea, TextField } from '@/shared/ui';
import { swatchBg } from '../lib/colors';
import type { ProjectFormValues } from '../lib/form';
import { ColorSwatchPicker } from './ColorSwatchPicker';

type Errors = Partial<Record<keyof ProjectFormValues | 'form', string>>;
const validate = (v: ProjectFormValues, lang: string): Errors => {
  const e: Errors = {};
  const n = v.name.trim().length;
  if (n < PROJECT_LIMITS.nameMin)
    e.name = lang === 'fa' ? 'پیش از ذخیره، نام پروژه را وارد کنید.' : 'Enter a project name before saving.';
  else if (n > PROJECT_LIMITS.nameMax)
    e.name =
      lang === 'fa'
        ? `${PROJECT_LIMITS.nameMax} نویسه یا کمتر وارد کنید.`
        : `Use ${PROJECT_LIMITS.nameMax} characters or fewer.`;
  if (v.description.length > PROJECT_LIMITS.descriptionMax)
    e.description =
      lang === 'fa'
        ? `${PROJECT_LIMITS.descriptionMax} نویسه یا کمتر وارد کنید.`
        : `Use ${PROJECT_LIMITS.descriptionMax} characters or fewer.`;
  return e;
};

interface Props {
  mode: 'add' | 'edit';
  initial: ProjectFormValues;
  /** edit mode: shows live stats in the preview */
  project?: ProjectDetailDto;
  /** workspaces the user can add projects to (personal + groups they administer) */
  workspaces: { id: string; name: string }[];
  submitting: boolean;
  serverError?: unknown;
  onSubmit: (v: ProjectFormValues) => Promise<(() => void) | void>;
  onCancel: () => void;
  onDelete?: () => void;
  /** set to true right before leaving after a successful delete, so the unsaved-changes guard stays out of the way */
  bypassRef?: MutableRefObject<boolean>;
}

/** One form for Add and Edit project, desktop and mobile, with the live "Project preview" aside from the design. */
export function ProjectForm({
  mode,
  initial,
  project,
  workspaces,
  submitting,
  serverError,
  onSubmit,
  onCancel,
  onDelete,
  bypassRef,
}: Props) {
  const { t, lang } = useT();
  const [v, setV] = useState(initial);
  const [touched, setTouched] = useState(false);
  const dirty = useMemo(() => JSON.stringify(v) !== JSON.stringify(initial), [v, initial]);
  const guard = useUnsavedGuard(dirty, bypassRef);
  const up = <K extends keyof ProjectFormValues>(k: K, val: ProjectFormValues[K]) =>
    setV((p) => ({ ...p, [k]: val }));

  const api = serverError instanceof ApiError ? serverError : null;
  const local = touched ? validate(v, lang) : {};
  const err = (k: keyof ProjectFormValues) => local[k] ?? api?.fieldMessage(k);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (Object.keys(validate(v, lang)).length) return;
    try {
      const after = await onSubmit(v);
      guard.markSaved();
      after?.();
    } catch {
      /* the page passes serverError back in */
    }
  };

  const preview = (
    <Card
      padding="lg"
      data-testid="project-preview"
      aria-label={lang === 'fa' ? 'پیش‌نمایش پروژه' : 'Project preview'}
    >
      <p className="text-caption text-link uppercase tracking-[0.04em]">
        {lang === 'fa' ? 'پیش‌نمایش پروژه' : 'Project preview'}
      </p>
      <div className="mt-4 flex items-center gap-3">
        <span className={`size-3 shrink-0 rounded-full ${swatchBg[v.color]}`} aria-hidden="true" />
        <h2 className="text-heading text-ink min-w-0 break-words font-medium">
          {v.name.trim() || (
            <span className="text-ink-subtle">
              {lang === 'fa' ? 'یک نام مشخص انتخاب کنید' : 'Choose a unique name'}
            </span>
          )}
        </h2>
      </div>
      {v.description.trim() ? (
        <p className="text-body text-ink-muted mt-2 break-words">{v.description.trim()}</p>
      ) : null}
      <p className="text-meta text-ink-muted mt-4">
        {mode === 'edit' && project
          ? lang === 'fa'
            ? `${project.taskCount} وظیفه · ${project.doneCount} انجام شده · ${project.openTaskCount} باز`
            : `${project.taskCount} task${project.taskCount === 1 ? '' : 's'} · ${project.doneCount} completed · ${project.openTaskCount} open`
          : lang === 'fa'
            ? 'هنوز وظیفه‌ای وجود ندارد. اولین وظیفه را از جزئیات پروژه اضافه کنید.'
            : 'No tasks yet. Add the first task from Project Details.'}
      </p>
      <p className="text-caption text-ink-subtle mt-4">
        {mode === 'edit'
          ? lang === 'fa'
            ? 'حذف پروژه وظایف آن را نگه می‌دارد: وظایف به صندوق ورودی منتقل می‌شوند.'
            : 'Deleting a project keeps its tasks: they move to your Inbox, completed history included.'
          : lang === 'fa'
            ? 'وظایف شخصی خصوصی می‌مانند. پروژه‌های گروهی با اعضای گروه به اشتراک گذاشته می‌شوند.'
            : 'Personal tasks stay private. Group projects are shared with their group.'}
      </p>
    </Card>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <form
        onSubmit={submit}
        noValidate
        aria-label={mode === 'add' ? (lang === 'fa' ? 'افزودن پروژه' : 'Add project') : lang === 'fa' ? 'ویرایش پروژه' : 'Edit project'}
        data-testid="project-form"
        className="flex flex-col gap-5"
      >
        {api && !api.details.length ? (
          <Alert
            tone="error"
            title={lang === 'fa' ? 'تغییرات شما ذخیره نشد' : 'Your changes weren’t saved'}
          >
            {api.message} {lang === 'fa' ? 'ویرایش‌های شما هنوز اینجا هستند.' : 'Your edits are still here.'}
          </Alert>
        ) : null}
        <TextField
          label={lang === 'fa' ? 'نام پروژه' : 'Project name'}
          required
          autoFocus={mode === 'add'}
          value={v.name}
          onChange={(e) => up('name', e.target.value)}
          error={err('name')}
          helper={lang === 'fa' ? 'اجباری · ۱ تا ۸۰ نویسه' : 'Required · 1–80 characters'}
          placeholder={lang === 'fa' ? 'مثلاً راه‌اندازی وب‌سایت' : 'e.g. Website launch'}
        />
        <TextArea
          label={lang === 'fa' ? 'توضیحات' : 'Description'}
          value={v.description}
          onChange={(e) => up('description', e.target.value)}
          error={err('description')}
          placeholder={
            lang === 'fa'
              ? 'فضایی متمرکز برای راه‌اندازی وب‌سایت.'
              : 'A focused space for the website launch.'
          }
        />
        <div className="grid gap-5 md:grid-cols-2">
          <Select
            label={lang === 'fa' ? 'فضای کاری' : 'Workspace'}
            value={v.groupId}
            disabled={mode === 'edit'}
            onChange={(e) => up('groupId', e.target.value)}
            helper={
              mode === 'edit'
                ? lang === 'fa'
                  ? 'پروژه در فضای کاری خود باقی می‌ماند.'
                  : 'A project stays in its workspace.'
                : undefined
            }
          >
            {workspaces.map((w) => (
              <option key={w.id || 'personal'} value={w.id}>
                {w.name}
              </option>
            ))}
          </Select>
          <Select
            label={lang === 'fa' ? 'وضعیت' : 'Status'}
            value={v.status}
            onChange={(e) => up('status', e.target.value as ProjectStatus)}
            helper={
              v.status === 'ARCHIVED'
                ? lang === 'fa'
                  ? 'پروژه‌های آرشیو شده از لیست‌های فعال پنهان می‌شوند.'
                  : 'Archived projects are hidden from Active lists.'
                : undefined
            }
          >
            <option value="ACTIVE">{lang === 'fa' ? 'فعال' : 'Active'}</option>
            <option value="ARCHIVED">{lang === 'fa' ? 'آرشیو شده' : 'Archived'}</option>
          </Select>
        </div>
        <ColorSwatchPicker
          label={lang === 'fa' ? 'رنگ پروژه' : 'Project color'}
          value={v.color}
          onChange={(c) => up('color', c)}
        />
        <div className="lg:hidden">{preview}</div>
        <FormActions
          end={
            mode === 'edit' && onDelete ? (
              <Button
                variant="danger"
                leadingIcon="delete"
                onClick={onDelete}
                data-testid="project-delete"
              >
                {lang === 'fa' ? 'حذف پروژه' : 'Delete project'}
              </Button>
            ) : undefined
          }
        >
          <Button onClick={onCancel} data-testid="form-cancel">
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={submitting} data-testid="form-submit">
            {submitting
              ? lang === 'fa'
                ? 'در حال ذخیره…'
                : 'Saving…'
              : mode === 'add'
                ? lang === 'fa'
                  ? 'افزودن پروژه'
                  : 'Add project'
                : lang === 'fa'
                  ? 'ذخیره تغییرات'
                  : 'Save changes'}
          </Button>
        </FormActions>
        {guard.dialog}
      </form>
      <aside className="max-lg:hidden">{preview}</aside>
    </div>
  );
}
