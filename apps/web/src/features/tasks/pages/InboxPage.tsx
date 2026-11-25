import { PageContainer, PageHeader, SplitLayout } from '@/layouts';
import { toPersianDigits } from '@/shared/lib/dates';
import { Button, EmptyState, ErrorState, Icon, ListSkeleton } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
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
  const { t, language } = useT();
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
        title={t('inboxTitle', 'Inbox')}
        titleAdornment={<Icon name="inbox" className="text-ink-muted" />}
        subtitle={t('inboxSubtitle', 'Capture now. Make sense of it when you’re ready.')}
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
          searchLabel={language === 'fa' ? 'جستجوی صندوق ورودی' : 'Search inbox'}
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
          panelTitle={t('taskDetails', 'Task details')}
          panel={taskId ? <TaskDetailPanel taskId={taskId} onClose={close} /> : null}
        >
          <h2 className="text-body mb-2 flex items-baseline justify-between font-semibold">
            <span>
              <span className="max-md:hidden">
                {language === 'fa' ? 'وظایف ثبت‌شده' : 'Captured tasks'}
              </span>
              <span className="md:hidden">
                {language === 'fa'
                  ? `افکار نامرتب · ${toPersianDigits(list.total)}`
                  : `Unsorted thoughts · ${list.total}`}
              </span>
            </span>
            <span className="text-caption text-ink-muted font-normal">
              {filters.sort === 'created'
                ? filters.order === 'desc'
                  ? language === 'fa'
                    ? 'جدیدترین اول'
                    : 'Newest first'
                  : language === 'fa'
                    ? 'قدیمی‌ترین اول'
                    : 'Oldest first'
                : ''}
            </span>
          </h2>
          {list.isPending ? (
            <ListSkeleton rows={4} />
          ) : list.isError ? (
            <ErrorState
              title={language === 'fa' ? 'بارگذاری صندوق ورودی با خطا مواجه شد.' : 'Couldn’t load your inbox.'}
              onRetry={() => void list.refetch()}
            />
          ) : list.items.length === 0 ? (
            isActive ? (
              <EmptyState
                title={t('emptyFiltersTitle', 'Nothing matches those filters.')}
                action={<Button onClick={reset}>{t('clearFilters', 'Clear filters')}</Button>}
              />
            ) : (
              <EmptyState title={t('emptyInboxTitle', 'Your inbox is clear.')}>
                {t('emptyInboxMsg', 'A thought can be enough. Capture one above whenever it comes.')}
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
                    {t('showMore', 'Show more')}
                  </Button>
                </div>
              ) : null}
              <p className="text-caption text-ink-subtle mt-6">
                {language === 'fa'
                  ? 'یک فکر ساده هم کافیست. هر زمان آماده بودید تاریخ یا #پروژه را به آن اضافه کنید.'
                  : 'A thought can be enough. Add a date or #project whenever you’re ready.'}
              </p>
            </>
          )}
        </SplitLayout>
      </div>
      <BatchActionBar selectedTasks={batch.selectedItems} onClearSelection={batch.clearSelection} />
    </PageContainer>
  );
}
