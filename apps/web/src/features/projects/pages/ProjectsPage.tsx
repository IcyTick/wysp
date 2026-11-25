import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { PROJECT_STATUS_FILTER, type ProjectSort, type ProjectStatusFilter } from '@wysp/shared';
import { PageContainer, PageHeader } from '@/layouts';
import { formatLong, toPersianDigits } from '@/shared/lib/dates';
import { useT } from '@/shared/lib/i18n';
import {
  Alert,
  Button,
  DropdownMenu,
  EmptyState,
  ErrorState,
  ListSkeleton,
  SearchField,
  SegmentedControl,
  useToast,
} from '@/shared/ui';
import { useOpenTask, useToday } from '@/features/tasks/hooks/useOpenTask';
import { useTaskActions } from '@/features/tasks/hooks/useTaskActions';
import { verifyTaskAccess } from '@/features/tasks/lib/task-access';
import { useProjectCounts, useProjectList } from '../hooks/queries';
import { ProjectSection } from '../components/ProjectSection';

/** Tasks grouped by project. Filters (Active / Archived / All, search, sort) live in the URL. */
export function ProjectsPage() {
  const { t, lang } = useT();
  const today = useToday();
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const actions = useTaskActions();
  const [sp, setSp] = useSearchParams();
  const loc = useLocation();
  const notice = (loc.state as { notice?: { title: string; body?: string } } | null)?.notice;
  const { open } = useOpenTask();
  void open;

  const sorts: { value: ProjectSort; label: string }[] = useMemo(
    () => [
      {
        value: 'updated',
        label: lang === 'fa' ? 'به‌تازگی به‌روزرسانی شده' : 'Recently updated',
      },
      { value: 'name', label: lang === 'fa' ? 'نام' : 'Name' },
      { value: 'created', label: lang === 'fa' ? 'جدیدترین' : 'Newest' },
    ],
    [lang],
  );

  const raw = sp.get('status');
  const status: ProjectStatusFilter = (PROJECT_STATUS_FILTER as readonly string[]).includes(
    raw ?? '',
  )
    ? (raw as ProjectStatusFilter)
    : 'ACTIVE';
  const sort = (sorts.find((s) => s.value === sp.get('sort'))?.value ?? 'updated') as ProjectSort;
  const q = sp.get('q') ?? '';
  const set = useCallback(
    (k: string, v: string, def = '') =>
      setSp(
        (p) => {
          const n = new URLSearchParams(p);
          if (v === def) n.delete(k);
          else n.set(k, v);
          return n;
        },
        { replace: true },
      ),
    [setSp],
  );

  const counts = useProjectCounts();
  const list = useProjectList({ status, q: q || undefined, sort, preview: true });
  const c = counts.data;

  return (
    <PageContainer>
      <PageHeader
        eyebrow={lang === 'fa' ? 'مکانی برای کارهای با اهمیت' : 'A home for the things that matter'}
        title={t('nav.projects')}
        subtitle={
          lang === 'fa'
            ? `وظایف بر اساس پروژه · ${formatLong(today, lang)}`
            : `Tasks grouped by project · ${formatLong(today)}`
        }
        actions={
          <Button
            variant="primary"
            leadingIcon="add"
            onClick={() => nav('/projects/new?from=/projects')}
            data-testid="add-project"
          >
            {t('addProject', 'Add project')}
          </Button>
        }
      />
      {notice ? (
        <Alert tone="success" title={notice.title} className="mt-6">
          {notice.body}
        </Alert>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-3" data-testid="project-filters">
        <SegmentedControl
          label={lang === 'fa' ? 'وضعیت پروژه' : 'Project status'}
          value={status}
          onChange={(v: ProjectStatusFilter) => set('status', v, 'ACTIVE')}
          options={[
            {
              value: 'ACTIVE',
              label:
                lang === 'fa'
                  ? `فعال${c ? ` · ${toPersianDigits(c.active)}` : ''}`
                  : `Active${c ? ` · ${c.active}` : ''}`,
            },
            {
              value: 'ARCHIVED',
              label:
                lang === 'fa'
                  ? `آرشیو شده${c ? ` · ${toPersianDigits(c.archived)}` : ''}`
                  : `Archived${c ? ` · ${c.archived}` : ''}`,
            },
            {
              value: 'ALL',
              label:
                lang === 'fa'
                  ? `همه${c ? ` · ${toPersianDigits(c.active + c.archived)}` : ''}`
                  : `All${c ? ` · ${c.active + c.archived}` : ''}`,
            },
          ]}
          compact
        />
        <DropdownMenu
          align="start"
          trigger={
            <Button variant="secondary" trailingIcon="down" className="h-9 px-3">
              {lang === 'fa' ? 'مرتب‌سازی: ' : 'Sort: '}
              {sorts.find((s) => s.value === sort)!.label}
            </Button>
          }
          items={sorts.map((s) => ({
            key: s.value,
            label: s.label,
            selected: sort === s.value,
            onSelect: () => set('sort', s.value, 'updated'),
          }))}
        />
        <SearchField
          value={q}
          onChange={(v) => set('q', v)}
          label={lang === 'fa' ? 'جستجوی پروژه‌ها' : 'Search projects'}
          testId="project-search"
          className="min-w-0 flex-1 md:max-w-64 md:flex-none"
        />
      </div>

      <div className="mt-8">
        {list.isPending ? (
          <ListSkeleton rows={4} />
        ) : list.isError ? (
          <ErrorState
            title={lang === 'fa' ? 'بارگیری پروژه‌ها امکان‌پذیر نبود.' : 'Couldn’t load your projects.'}
            onRetry={() => void list.refetch()}
          />
        ) : list.data.length === 0 ? (
          q || status !== 'ACTIVE' ? (
            <EmptyState
              title={
                q
                  ? lang === 'fa'
                    ? 'هیچ پروژه‌ای با جستجو مطابقت ندارد.'
                    : 'No projects match that search.'
                  : status === 'ARCHIVED'
                    ? lang === 'fa'
                      ? 'هیچ پروژه آرشیو شده‌ای وجود ندارد.'
                      : 'No archived projects.'
                    : lang === 'fa'
                      ? 'هیچ پروژه‌ای اینجا نیست.'
                      : 'No projects here.'
              }
              action={
                <Button onClick={() => setSp({}, { replace: true })}>
                  {lang === 'fa' ? 'پاک کردن فیلترها' : 'Clear filters'}
                </Button>
              }
            />
          ) : (
            <EmptyState
              title={
                lang === 'fa' ? 'مکانی برای کارهای با اهمیت.' : 'A home for the things that matter.'
              }
              action={
                <Button
                  variant="primary"
                  leadingIcon="add"
                  onClick={() => nav('/projects/new?from=/projects')}
                >
                  {lang === 'fa' ? 'اولین پروژه خود را بسازید' : 'Add your first project'}
                </Button>
              }
            >
              {lang === 'fa'
                ? 'پروژه‌ها وظایف مرتبط را گروه‌بندی می‌کنند و پیشرفت کارها در یک نگاه مشخص است.'
                : 'Projects group related tasks, with progress you can see at a glance.'}
            </EmptyState>
          )
        ) : (
          list.data.map((p) => (
            <ProjectSection
              key={p.id}
              project={p}
              today={today}
              canEdit
              actions={actions}
              onOpenTask={async (task) => {
                const verified = await verifyTaskAccess({
                  qc,
                  taskId: task.id,
                  expectedUpdatedAt: task.updatedAt,
                  lang,
                  toast,
                });
                if (!verified) return;
                nav(`/projects/${p.id}?task=${verified.id}`, {
                  state: { expectedUpdatedAt: verified.updatedAt },
                });
              }}
              onEdit={() => nav(`/projects/${p.id}/edit?from=/projects`)}
            />
          ))
        )}
      </div>
    </PageContainer>
  );
}
