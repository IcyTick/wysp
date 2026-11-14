import { PageContainer, PageHeader, SplitLayout } from '@/layouts';
import { Button, EmptyState, ErrorState, Icon, ListSkeleton } from '@/shared/ui';
import { BatchActionBar } from '../components/BatchActionBar';
import { QuickCapture } from '../components/QuickCapture';
import { TaskDetailPanel } from '../components/TaskDetailPanel';
import { TaskFilterBar } from '../components/TaskFilterBar';
import { TaskRow } from '../components/TaskRow';
import { useTaskList } from '../hooks/queries';
import { useBatchSelection } from '../hooks/useBatchSelection';
import { useOpenTask, useToday } from '../hooks/useOpenTask';
import { useTaskActions } from '../hooks/useTaskActions';
import { useTaskFilters } from '../lib/filters';

/** Capture now. Make sense of it when you’re ready. (Inbox = tasks without a project.) */
export function InboxPage() {
  const today = useToday();
  const actions = useTaskActions();
  const { taskId, open, close } = useOpenTask();
  const { filters, set, reset, isActive, query } = useTaskFilters({
    sort: 'created',
    order: 'desc',
    hideCompleted: true,
  });
  const list = useTaskList({ ...query, projectId: 'inbox', today, pageSize: 50 });
  const batch = useBatchSelection(list.items);

  return (
    <PageContainer>
      <PageHeader
        title="Inbox"
        titleAdornment={<Icon name="inbox" className="text-ink-muted" />}
        subtitle="Capture now. Make sense of it when you’re ready."
      />
      <div className="mt-8">
        <QuickCapture />
      </div>
      <div className="mt-8">
        <TaskFilterBar
          filters={filters}
          set={set}
          reset={reset}
          isActive={isActive}
          total={list.total}
          searchLabel="Search inbox"
          show={{ status: true, project: false }}
          compact
          sortKeys={['created', 'due', 'priority', 'title']}
          selectionProps={{
            selectionMode: batch.selectionMode,
            onToggleSelectionMode: batch.toggleSelectionMode,
            isAllSelected: batch.isAllSelected,
            onToggleSelectAll: batch.toggleSelectAll,
            selectedCount: batch.selectedCount,
          }}
        />
      </div>
      <div className="mt-6">
        <SplitLayout
          panelOpen={!!taskId}
          onClosePanel={close}
          panelTitle="Task details"
          panel={taskId ? <TaskDetailPanel taskId={taskId} onClose={close} /> : null}
        >
          <h2 className="text-body mb-2 flex items-baseline justify-between font-semibold">
            <span>
              <span className="max-md:hidden">Captured tasks</span>
              <span className="md:hidden">Unsorted thoughts · {list.total}</span>
            </span>
            <span className="text-caption text-ink-muted font-normal">
              {filters.sort === 'created'
                ? filters.order === 'desc'
                  ? 'Newest first'
                  : 'Oldest first'
                : ''}
            </span>
          </h2>
          {list.isPending ? (
            <ListSkeleton rows={4} />
          ) : list.isError ? (
            <ErrorState title="Couldn’t load your inbox." onRetry={() => void list.refetch()} />
          ) : list.items.length === 0 ? (
            isActive ? (
              <EmptyState
                title="Nothing matches those filters."
                action={<Button onClick={reset}>Clear filters</Button>}
              />
            ) : (
              <EmptyState title="Your inbox is clear.">
                A thought can be enough. Capture one above whenever it comes.
              </EmptyState>
            )
          ) : (
            <>
              <ul className="m-0 flex list-none flex-col p-0 px-1" data-testid="inbox-list">
                {list.items.map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    today={today}
                    context="inbox"
                    variant="plain"
                    selected={t.id === taskId}
                    onOpen={open}
                    actions={actions}
                    isBatchSelected={batch.selectedIds.has(t.id)}
                    onToggleBatchSelect={batch.toggleSelect}
                    onStartBatchSelect={batch.startSelectionWith}
                    selectionMode={batch.selectionMode}
                  />
                ))}
              </ul>
              {list.hasNextPage ? (
                <div className="mt-6 text-center">
                  <Button
                    loading={list.isFetchingNextPage}
                    onClick={() => void list.fetchNextPage()}
                  >
                    Show more
                  </Button>
                </div>
              ) : null}
              <p className="text-caption text-ink-subtle mt-6">
                A thought can be enough. Add a date or #project whenever you’re ready.
              </p>
            </>
          )}
        </SplitLayout>
      </div>
      <BatchActionBar selectedTasks={batch.selectedItems} onClearSelection={batch.clearSelection} />
    </PageContainer>
  );
}
