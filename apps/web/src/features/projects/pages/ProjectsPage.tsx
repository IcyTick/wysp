import { useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { PROJECT_STATUS_FILTER, type ProjectSort, type ProjectStatusFilter } from '@wysp/shared';
import { PageContainer, PageHeader } from '@/layouts';
import { formatLong } from '@/shared/lib/dates';
import {
  Alert,
  Button,
  DropdownMenu,
  EmptyState,
  ErrorState,
  ListSkeleton,
  SearchField,
  SegmentedControl,
} from '@/shared/ui';
import { useOpenTask, useToday } from '@/features/tasks/hooks/useOpenTask';
import { useTaskActions } from '@/features/tasks/hooks/useTaskActions';
import { useProjectCounts, useProjectList } from '../hooks/queries';
import { ProjectSection } from '../components/ProjectSection';

const SORTS: { value: ProjectSort; label: string }[] = [
  { value: 'updated', label: 'Recently updated' },
  { value: 'name', label: 'Name' },
  { value: 'created', label: 'Newest' },
];

/** Tasks grouped by project. Filters (Active / Archived / All, search, sort) live in the URL. */
export function ProjectsPage() {
  const today = useToday();
  const nav = useNavigate();
  const actions = useTaskActions();
  const [sp, setSp] = useSearchParams();
  const loc = useLocation();
  const notice = (loc.state as { notice?: { title: string; body?: string } } | null)?.notice;
  const { open } = useOpenTask();
  void open;

  const raw = sp.get('status');
  const status: ProjectStatusFilter = (PROJECT_STATUS_FILTER as readonly string[]).includes(
    raw ?? '',
  )
    ? (raw as ProjectStatusFilter)
    : 'ACTIVE';
  const sort = (SORTS.find((s) => s.value === sp.get('sort'))?.value ?? 'updated') as ProjectSort;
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
        eyebrow="A home for the things that matter"
        title="Projects"
        subtitle={`Tasks grouped by project · ${formatLong(today)}`}
        actions={
          <Button
            variant="primary"
            leadingIcon="add"
            onClick={() => nav('/projects/new?from=/projects')}
            data-testid="add-project"
          >
            Add project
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
          label="Project status"
          value={status}
          onChange={(v: ProjectStatusFilter) => set('status', v, 'ACTIVE')}
          options={[
            { value: 'ACTIVE', label: `Active${c ? ` · ${c.active}` : ''}` },
            { value: 'ARCHIVED', label: `Archived${c ? ` · ${c.archived}` : ''}` },
            { value: 'ALL', label: `All${c ? ` · ${c.active + c.archived}` : ''}` },
          ]}
          compact
        />
        <DropdownMenu
          align="start"
          trigger={
            <Button variant="secondary" trailingIcon="down" className="h-9 px-3">
              Sort: {SORTS.find((s) => s.value === sort)!.label}
            </Button>
          }
          items={SORTS.map((s) => ({
            key: s.value,
            label: s.label,
            selected: sort === s.value,
            onSelect: () => set('sort', s.value, 'updated'),
          }))}
        />
        <SearchField
          value={q}
          onChange={(v) => set('q', v)}
          label="Search projects"
          testId="project-search"
          className="min-w-0 flex-1 md:max-w-64 md:flex-none"
        />
      </div>

      <div className="mt-8">
        {list.isPending ? (
          <ListSkeleton rows={4} />
        ) : list.isError ? (
          <ErrorState title="Couldn’t load your projects." onRetry={() => void list.refetch()} />
        ) : list.data.length === 0 ? (
          q || status !== 'ACTIVE' ? (
            <EmptyState
              title={
                q
                  ? 'No projects match that search.'
                  : status === 'ARCHIVED'
                    ? 'No archived projects.'
                    : 'No projects here.'
              }
              action={<Button onClick={() => setSp({}, { replace: true })}>Clear filters</Button>}
            />
          ) : (
            <EmptyState
              title="A home for the things that matter."
              action={
                <Button
                  variant="primary"
                  leadingIcon="add"
                  onClick={() => nav('/projects/new?from=/projects')}
                >
                  Add your first project
                </Button>
              }
            >
              Projects group related tasks, with progress you can see at a glance.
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
              onOpenTask={(id) => nav(`/projects/${p.id}?task=${id}`)}
              onEdit={() => nav(`/projects/${p.id}/edit?from=/projects`)}
            />
          ))
        )}
      </div>
    </PageContainer>
  );
}
