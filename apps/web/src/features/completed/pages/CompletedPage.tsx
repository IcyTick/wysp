import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { formatEyebrowDate } from '@/shared/lib/date';
import { formatMid, formatShort, relativeDay, toPersianDigits } from '@/shared/lib/dates';
import {
  Button,
  Card,
  Checkbox,
  DropdownMenu,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  Kbd,
  ListSkeleton,
} from '@/shared/ui';
import { PageContainer, PageHeader, SplitLayout } from '@/layouts';
import { useLongPress } from '@/shared/hooks/useLongPress';
import { useT } from '@/shared/lib/i18n';
import { BatchActionBar } from '@/features/tasks/components/BatchActionBar';
import { ConfirmDeleteDialog } from '@/features/tasks/components/ConfirmDeleteDialog';
import { TaskDetailPanel } from '@/features/tasks/components/TaskDetailPanel';
import { useProjects, useTaskList } from '@/features/tasks/hooks/queries';
import { useBatchSelection } from '@/features/tasks/hooks/useBatchSelection';
import { useOpenTask, useToday } from '@/features/tasks/hooks/useOpenTask';
import { useTaskActions } from '@/features/tasks/hooks/useTaskActions';
import {
  createTaskDragGhost,
  createTouchDragPill,
  emitTaskDragCancel,
  emitTaskDragDrop,
  emitTaskDragMove,
  useTaskDragStore,
} from '@/features/tasks/lib/taskDrag';
import type { TaskDto } from '@wysp/shared';

function getCompletedDateKey(task: TaskDto): string {
  const ts = task.completedAt ?? task.updatedAt;
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getCompletedTime(task: TaskDto, lang: string): string {
  const ts = task.completedAt ?? task.updatedAt;
  const d = new Date(ts);
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  const raw = `${hours}:${mins}`;
  return lang === 'fa' ? toPersianDigits(raw) : raw;
}

const CompletedTaskRow = memo(function CompletedTaskRow({
  task,
  isSelected,
  isBatchSelected,
  selectionMode,
  onOpen,
  onToggleSelect,
  onStartSelect,
  onToggleDone,
  onEdit,
  onDelete,
}: {
  task: TaskDto;
  isSelected: boolean;
  isBatchSelected: boolean;
  selectionMode: boolean;
  onOpen: (task: TaskDto) => void;
  onToggleSelect: (task: TaskDto) => void;
  onStartSelect: (task: TaskDto) => void;
  onToggleDone: (task: TaskDto) => void;
  onEdit: (task: TaskDto) => void;
  onDelete: (task: TaskDto) => void;
}) {
  const { t, lang } = useT();
  const timeStr = getCompletedTime(task, lang);
  const projName = task.project?.name ?? (lang === 'fa' ? 'شخصی' : 'Personal');
  const rowRef = useRef<HTMLLIElement>(null);
  const isDraggingRef = useRef(false);
  const isCurrentlyDragged = useTaskDragStore((s) => s.draggedTask?.id === task.id);

  const longPress = useLongPress({
    threshold: 1000,
    moveTolerance: 10,
    onLongPress: () => onStartSelect(task),
    onClick: () => {
      if (isDraggingRef.current) return;
      if (selectionMode) {
        onToggleSelect(task);
      } else {
        onOpen(task);
      }
    },
  });

  const touchStateRef = useRef<{
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    pill: HTMLElement | null;
    isDragging: boolean;
    timer: ReturnType<typeof setTimeout> | null;
    didMove: boolean;
  }>({
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    pill: null,
    isDragging: false,
    timer: null,
    didMove: false,
  });

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const onNativeTouchMove = (e: TouchEvent) => {
      if (touchStateRef.current.isDragging) e.preventDefault();
    };
    el.addEventListener('touchmove', onNativeTouchMove, { passive: false });
    return () => {
      el.removeEventListener('touchmove', onNativeTouchMove);
      if (touchStateRef.current.timer) clearTimeout(touchStateRef.current.timer);
      if (touchStateRef.current.pill) touchStateRef.current.pill.remove();
    };
  }, []);

  return (
    <li
      ref={rowRef}
      role="button"
      tabIndex={0}
      aria-selected={isBatchSelected}
      draggable
      onDragStart={(e) => {
        const target = e.target as HTMLElement;
        if (target.closest('button, [role=menu], input, label, a')) {
          e.preventDefault();
          return;
        }
        isDraggingRef.current = true;
        const ghost = createTaskDragGhost(task.title);
        e.dataTransfer.setDragImage(ghost, 20, 16);
        setTimeout(() => {
          if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
        }, 0);
        e.dataTransfer.setData('text/plain', task.id);
        e.dataTransfer.setData(
          'application/json',
          JSON.stringify({ id: task.id, title: task.title }),
        );
        e.dataTransfer.effectAllowed = 'move';
        useTaskDragStore.getState().startDrag(task);
      }}
      onDragEnd={() => {
        if (!useTaskDragStore.getState().isDropping) {
          useTaskDragStore.getState().endDrag();
        }
        setTimeout(() => {
          isDraggingRef.current = false;
        }, 100);
      }}
      onTouchStart={(e) => {
        const target = e.target as HTMLElement;
        if (target.closest('button, [role=menu], input, label, a')) return;
        const touch = e.touches[0];
        if (!touch) return;
        const startX = touch.clientX;
        const startY = touch.clientY;
        if (touchStateRef.current.timer) clearTimeout(touchStateRef.current.timer);
        touchStateRef.current = {
          startX,
          startY,
          lastX: startX,
          lastY: startY,
          pill: null,
          isDragging: false,
          didMove: false,
          timer: setTimeout(() => {
            const state = touchStateRef.current;
            state.isDragging = true;
            isDraggingRef.current = true;
            const pill = createTouchDragPill(task.title);
            pill.style.transform = `translate3d(${startX - 30}px, ${startY - 40}px, 0)`;
            state.pill = pill;
            useTaskDragStore.getState().startDrag(task);
            emitTaskDragMove(startX, startY);
          }, 260),
        };
      }}
      onTouchMove={(e) => {
        const touch = e.touches[0];
        if (!touch) return;
        const state = touchStateRef.current;
        state.lastX = touch.clientX;
        state.lastY = touch.clientY;
        if (Math.hypot(touch.clientX - state.startX, touch.clientY - state.startY) > 8) {
          state.didMove = true;
          if (state.timer && !state.isDragging) {
            clearTimeout(state.timer);
            state.timer = null;
          }
        }
        if (state.isDragging) {
          if (state.pill) {
            state.pill.style.transform = `translate3d(${touch.clientX - 30}px, ${touch.clientY - 40}px, 0)`;
          }
          emitTaskDragMove(touch.clientX, touch.clientY);
        }
      }}
      onTouchEnd={(e) => {
        const state = touchStateRef.current;
        if (state.timer) clearTimeout(state.timer);
        if (state.isDragging) {
          if (state.pill) {
            state.pill.remove();
            state.pill = null;
          }
          state.isDragging = false;
          const endTouch = e.changedTouches[0];
          const endX = endTouch ? endTouch.clientX : state.lastX;
          const endY = endTouch ? endTouch.clientY : state.lastY;
          emitTaskDragDrop(endX, endY);
          setTimeout(() => {
            isDraggingRef.current = false;
          }, 100);
        }
      }}
      onTouchCancel={() => {
        const state = touchStateRef.current;
        if (state.timer) clearTimeout(state.timer);
        if (state.isDragging) {
          if (state.pill) {
            state.pill.remove();
            state.pill = null;
          }
          state.isDragging = false;
          useTaskDragStore.getState().endDrag();
          emitTaskDragCancel();
          setTimeout(() => {
            isDraggingRef.current = false;
          }, 100);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (selectionMode) {
            onToggleSelect(task);
          } else {
            onOpen(task);
          }
        }
      }}
      onPointerDown={longPress.onPointerDown}
      onPointerMove={longPress.onPointerMove}
      onPointerUp={longPress.onPointerUp}
      onPointerCancel={longPress.onPointerCancel}
      onContextMenu={longPress.onContextMenu}
      onClick={longPress.onClick}
      className={`hover:bg-surface flex cursor-grab cursor-pointer touch-pan-y select-none items-center justify-between gap-3 px-4 py-3.5 transition-colors active:cursor-grabbing md:px-5 ${
        isSelected ? 'bg-nav-active/20 ring-link ring-1' : ''
      } ${
        isBatchSelected
          ? 'bg-primary/10 border-l-primary border-l-4 rtl:border-l-0 rtl:border-r-primary rtl:border-r-4'
          : ''
      } ${isCurrentlyDragged ? 'scale-[0.98] opacity-40' : ''} ${
        longPress.isPressing ? 'scale-[0.99] transition-transform duration-200' : ''
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <Checkbox
            shape="circle"
            className="shrink-0"
            checked={true}
            onChange={() => onToggleDone(task)}
            aria-label={
              lang === 'fa'
                ? `بازگردانی «${task.title}» به حالت در انتظار`
                : `Mark “${task.title}” as not done`
            }
            data-testid={`restore-task-${task.id}`}
          />
        </div>
        <div className="min-w-0 flex-1 text-left rtl:text-right">
          <p className="text-body text-ink-muted truncate font-medium line-through">{task.title}</p>
          {task.description ? (
            <p className="text-caption text-ink-muted mt-0.5 truncate">{task.description}</p>
          ) : null}
          <p className="text-caption text-ink-subtle mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{timeStr}</span>
            <span>·</span>
            <span>{projName}</span>
            <span>·</span>
            <span className="text-link">{t('tasks.filterCompleted')}</span>
          </p>
        </div>
      </div>

      <div
        className="flex shrink-0 items-center gap-2"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <DropdownMenu
          align="end"
          trigger={
            <IconButton icon="more" label={t('common.actions')} variant="ghost" className="h-8 w-8" />
          }
          items={[
            {
              key: 'open',
              label: t('viewDetails', 'Open details'),
              icon: 'folderOpen',
              onSelect: () => onOpen(task),
            },
            {
              key: 'edit',
              label: t('editTask', 'Edit task'),
              icon: 'edit',
              onSelect: () => onEdit(task),
            },
            {
              key: 'select',
              label: isBatchSelected
                ? lang === 'fa'
                  ? 'لغو انتخاب'
                  : 'Deselect task'
                : lang === 'fa'
                  ? 'انتخاب وظیفه'
                  : 'Select task',
              icon: 'check',
              onSelect: () => onToggleSelect(task),
            },
            {
              key: 'restore',
              label: lang === 'fa' ? 'بازگردانی وظیفه' : 'Restore task',
              icon: 'retry',
              onSelect: () => onToggleDone(task),
            },
            {
              key: 'delete',
              label: lang === 'fa' ? 'حذف وظیفه…' : 'Delete task…',
              icon: 'delete',
              destructive: true,
              onSelect: () => onDelete(task),
            },
          ]}
        />
      </div>
    </li>
  );
});

export function CompletedPage() {
  const { t, lang } = useT();
  const today = useToday();
  const todayDate = useMemo(() => new Date(), []);
  const todayLong = useMemo(() => formatEyebrowDate(todayDate, lang).toUpperCase(), [todayDate, lang]);
  const actions = useTaskActions();
  const { taskId, open, close } = useOpenTask();

  const [selectedProjectId, setSelectedProjectId] = useState<string | undefined>();
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [taskToDelete, setTaskToDelete] = useState<TaskDto | null>(null);

  const { data: projects = [] } = useProjects('ALL');

  const {
    items: tasks,
    isPending,
    isError,
    refetch,
  } = useTaskList({
    status: ['DONE'],
    sort: 'completed',
    order: sortOrder,
    projectId: selectedProjectId,
    pageSize: 150,
  });

  const batch = useBatchSelection(tasks);

  const selectedProject = projects.find((p) => p.id === selectedProjectId);

  // Group tasks by completion day
  const groupedTasks = useMemo(() => {
    const groups: { dateKey: string; label: string; tasks: TaskDto[] }[] = [];
    const map = new Map<string, TaskDto[]>();

    for (const task of tasks) {
      const key = getCompletedDateKey(task);
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key)!.push(task);
    }

    for (const [dateKey, groupTasks] of map.entries()) {
      const rel = relativeDay(dateKey, today, lang);
      let label: string;
      if (rel === (lang === 'fa' ? 'امروز' : 'Today')) {
        label = `${lang === 'fa' ? 'امروز' : 'Today'} · ${formatShort(dateKey, lang)}`;
      } else if (rel === (lang === 'fa' ? 'دیروز' : 'Yesterday')) {
        label = `${lang === 'fa' ? 'دیروز' : 'Yesterday'} · ${formatMid(dateKey, lang)}`;
      } else {
        label = formatMid(dateKey, lang);
      }
      groups.push({ dateKey, label, tasks: groupTasks });
    }

    return groups;
  }, [tasks, today, lang]);

  const toggleGroup = (dateKey: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [dateKey]: !prev[dateKey] }));
  };

  const projectMenuItems = [
    {
      key: 'all',
      label: lang === 'fa' ? 'همه پروژه‌ها' : 'All projects',
      onSelect: () => setSelectedProjectId(undefined),
    },
    ...projects.map((p) => ({
      key: p.id,
      label: p.name,
      onSelect: () => setSelectedProjectId(p.id),
    })),
  ];

  const sortMenuItems = [
    {
      key: 'desc',
      label: lang === 'fa' ? 'جدیدترین تکمیل‌شده' : 'Newest completed first',
      onSelect: () => setSortOrder('desc'),
    },
    {
      key: 'asc',
      label: lang === 'fa' ? 'قدیمی‌ترین تکمیل‌شده' : 'Oldest completed first',
      onSelect: () => setSortOrder('asc'),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        eyebrow={todayLong}
        title={t('nav.completed')}
        subtitle={
          lang === 'fa'
            ? 'بررسی وظایف تکمیل‌شده، یا بازگردانی آن‌ها به پروژه.'
            : 'Review completed tasks, or restore them to their project.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DropdownMenu
              trigger={
                <Button
                  variant="secondary"
                  className="text-caption h-8 px-2.5"
                  trailingIcon="down"
                  data-testid="completed-project-filter"
                >
                  {selectedProject ? selectedProject.name : lang === 'fa' ? 'همه پروژه‌ها' : 'All projects'}
                </Button>
              }
              items={projectMenuItems}
            />

            <DropdownMenu
              trigger={
                <Button
                  variant="secondary"
                  className="text-caption h-8 px-2.5"
                  trailingIcon="down"
                  data-testid="completed-sort-menu"
                >
                  {sortOrder === 'desc'
                    ? lang === 'fa'
                      ? 'جدیدترین تکمیل‌شده'
                      : 'Newest completed first'
                    : lang === 'fa'
                      ? 'قدیمی‌ترین تکمیل‌شده'
                      : 'Oldest completed first'}
                </Button>
              }
              items={sortMenuItems}
            />

            {tasks.length > 0 && (
              <Button
                variant={batch.selectionMode ? 'primary' : 'secondary'}
                className="text-caption h-8 px-2.5"
                leadingIcon="check"
                onClick={batch.toggleSelectionMode}
                data-testid="completed-select-mode"
              >
                {batch.selectionMode
                  ? batch.selectedCount > 0
                    ? lang === 'fa'
                      ? `${batch.selectedCount} انتخاب شده`
                      : `${batch.selectedCount} selected`
                    : t('common.done')
                  : lang === 'fa'
                    ? 'انتخاب'
                    : 'Select'}
              </Button>
            )}
          </div>
        }
      />

      <div className="mt-8">
        <SplitLayout
          panelOpen={!!taskId}
          onClosePanel={close}
          panelTitle={t('tasks.details')}
          panel={taskId ? <TaskDetailPanel taskId={taskId} onClose={close} /> : null}
        >
          <div
            className={
              taskId
                ? 'grid grid-cols-1 items-start gap-8'
                : 'grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_320px]'
            }
          >
            {/* Main completed list */}
            <div className="flex min-w-0 flex-col gap-6">
              {isPending ? (
                <ListSkeleton rows={6} />
              ) : isError ? (
                <ErrorState onRetry={() => void refetch()} />
              ) : groupedTasks.length === 0 ? (
                <EmptyState
                  title={lang === 'fa' ? 'هنوز وظیفه تکمیل‌شده‌ای وجود ندارد.' : 'No completed tasks yet.'}
                  action={
                    selectedProjectId ? (
                      <Button onClick={() => setSelectedProjectId(undefined)}>
                        {lang === 'fa' ? 'نمایش همه پروژه‌ها' : 'Show all projects'}
                      </Button>
                    ) : undefined
                  }
                >
                  {lang === 'fa'
                    ? 'وظایف انجام‌شده اینجا باقی می‌مانند تا بتوانید کارهای پایان‌یافته را بررسی کنید یا به فضای کاری برگردانید.'
                    : 'Completed tasks will stay here so you can review finished work or restore items to your workspace.'}
                </EmptyState>
              ) : (
                groupedTasks.map((group) => {
                  const collapsed = !!collapsedGroups[group.dateKey];
                  return (
                    <div
                      key={group.dateKey}
                      className="border-line bg-surface/50 rounded-card overflow-hidden border"
                    >
                      <button
                        type="button"
                        onClick={() => toggleGroup(group.dateKey)}
                        className="hover:bg-surface-raised flex w-full items-center justify-between px-4 py-3 text-left rtl:text-right transition-colors"
                        aria-expanded={!collapsed}
                      >
                        <div className="flex items-center gap-2">
                          <Icon
                            name={collapsed ? 'chevron-right' : 'chevron-down'}
                            size="sm"
                            className="text-ink-muted"
                          />
                          <span className="text-body text-ink font-medium">{group.label}</span>
                          <span className="text-meta text-ink-subtle ml-1 rtl:ml-0 rtl:mr-1 font-mono">
                            {lang === 'fa' ? toPersianDigits(group.tasks.length) : group.tasks.length}
                          </span>
                        </div>
                      </button>

                      {!collapsed && (
                        <ul className="border-line divide-line divide-y border-t">
                          {group.tasks.map((task) => (
                            <CompletedTaskRow
                              key={task.id}
                              task={task}
                              isSelected={task.id === taskId}
                              isBatchSelected={batch.selectedIds.has(task.id)}
                              selectionMode={batch.selectionMode}
                              onOpen={open}
                              onToggleSelect={batch.toggleSelect}
                              onStartSelect={batch.startSelectionWith}
                              onToggleDone={actions.toggleDone}
                              onEdit={actions.edit}
                              onDelete={setTaskToDelete}
                            />
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop right aside: hidden when a task detail is shown */}
            {!taskId && (
              <div className="sticky top-20 hidden lg:block">
                <Card padding="lg" className="flex flex-col gap-3">
                  <h2 className="text-heading text-ink font-medium">
                    {lang === 'fa' ? 'بازگردانی وظیفه' : 'Restore a task'}
                  </h2>
                  <p className="text-body text-ink-muted leading-relaxed">
                    {lang === 'fa'
                      ? 'وظایف تکمیل‌شده اینجا می‌مانند. از دایره کنار هر ردیف برای بازگردانی آن به پروژه‌اش استفاده کنید، یا بلافاصله پس از تکمیل از واگرد استفاده کنید.'
                      : 'Completed tasks stay here. Click the circle on any row to move it back to its project, or use Undo right after completing it.'}
                  </p>
                  <div className="border-line text-caption text-ink-subtle flex items-center gap-1.5 border-t pt-3 font-medium">
                    <Kbd>⌘Z</Kbd>
                    <span>{lang === 'fa' ? 'واگرد آخرین اقدام' : 'Undo last action'}</span>
                  </div>
                </Card>
              </div>
            )}
          </div>
        </SplitLayout>
      </div>

      {taskToDelete && (
        <ConfirmDeleteDialog
          task={taskToDelete}
          open={!!taskToDelete}
          onClose={() => setTaskToDelete(null)}
          onConfirm={() => {
            actions.deleteTask(taskToDelete);
            setTaskToDelete(null);
          }}
        />
      )}

      <BatchActionBar selectedTasks={batch.selectedItems} onClearSelection={batch.clearSelection} />
    </PageContainer>
  );
}
