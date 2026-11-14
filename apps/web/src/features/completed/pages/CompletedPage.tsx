import { useMemo, useRef, useState } from 'react';
import { formatLong, formatMid, formatShort, localToday, relativeDay } from '@/shared/lib/dates';
import {
  Button,
  Card,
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
import { BatchActionBar } from '@/features/tasks/components/BatchActionBar';
import { ConfirmDeleteDialog } from '@/features/tasks/components/ConfirmDeleteDialog';
import { TaskDetailPanel } from '@/features/tasks/components/TaskDetailPanel';
import { useProjects, useTaskList } from '@/features/tasks/hooks/queries';
import { useBatchSelection } from '@/features/tasks/hooks/useBatchSelection';
import { useOpenTask, useToday } from '@/features/tasks/hooks/useOpenTask';
import { useTaskActions } from '@/features/tasks/hooks/useTaskActions';
import { createTaskDragGhost, useTaskDragStore } from '@/features/tasks/lib/taskDrag';
import type { TaskDto } from '@wysp/shared';

function getCompletedDateKey(task: TaskDto): string {
  const ts = task.completedAt ?? task.updatedAt;
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getCompletedTime(task: TaskDto): string {
  const ts = task.completedAt ?? task.updatedAt;
  const d = new Date(ts);
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${mins}`;
}

function CompletedTaskRow({
  task,
  isSelected,
  isBatchSelected,
  selectionMode,
  onOpen,
  onToggleSelect,
  onStartSelect,
  onToggleDone,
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
  onDelete: (task: TaskDto) => void;
}) {
  const timeStr = getCompletedTime(task);
  const projName = task.project?.name ?? 'Personal';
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

  return (
    <li
      role="button"
      tabIndex={0}
      aria-selected={isBatchSelected}
      draggable
      onDragStart={(e) => {
        const target = e.target as HTMLElement;
        if (target.closest('button, [role=menu], input, a')) {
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
        e.dataTransfer.effectAllowed = 'move';
        useTaskDragStore.getState().startDrag(task);
      }}
      onDragEnd={() => {
        useTaskDragStore.getState().endDrag();
        setTimeout(() => {
          isDraggingRef.current = false;
        }, 100);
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
      } ${isBatchSelected ? 'bg-primary/10 border-l-primary border-l-4' : ''} ${
        isCurrentlyDragged ? 'scale-[0.98] opacity-40' : ''
      } ${longPress.isPressing ? 'scale-[0.99] transition-transform duration-200' : ''}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div className="text-link mt-0.5 shrink-0">
          <Icon name="completed" size="md" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-body text-ink-muted truncate font-medium line-through">{task.title}</p>
          <p className="text-caption text-ink-subtle mt-0.5 flex flex-wrap items-center gap-2">
            <span>{timeStr}</span>
            <span>·</span>
            <span>{projName}</span>
            <span>·</span>
            <span className="text-link">Completed</span>
          </p>
        </div>
      </div>

      <div
        className="flex shrink-0 items-center gap-2"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <Button
          variant="secondary"
          className="text-caption h-8 px-2.5"
          onClick={() => onToggleDone(task)}
          data-testid={`restore-task-${task.id}`}
        >
          Restore
        </Button>

        <DropdownMenu
          align="end"
          trigger={
            <IconButton icon="more" label="Task options" variant="ghost" className="h-8 w-8" />
          }
          items={[
            {
              key: 'select',
              label: isBatchSelected ? 'Deselect task' : 'Select task',
              icon: 'check',
              onSelect: () => onToggleSelect(task),
            },
            {
              key: 'restore',
              label: 'Restore task',
              icon: 'retry',
              onSelect: () => onToggleDone(task),
            },
            {
              key: 'delete',
              label: 'Delete task…',
              icon: 'delete',
              destructive: true,
              onSelect: () => onDelete(task),
            },
          ]}
        />
      </div>
    </li>
  );
}

export function CompletedPage() {
  const today = useToday();
  const todayDate = useMemo(() => new Date(), []);
  const todayLong = useMemo(() => formatLong(localToday(todayDate)).toUpperCase(), [todayDate]);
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
      const rel = relativeDay(dateKey, today);
      let label: string;
      if (rel === 'Today') {
        label = `Today · ${formatShort(dateKey)}`;
      } else if (rel === 'Yesterday') {
        label = `Yesterday · ${formatMid(dateKey)}`;
      } else {
        label = formatMid(dateKey);
      }
      groups.push({ dateKey, label, tasks: groupTasks });
    }

    return groups;
  }, [tasks, today]);

  const toggleGroup = (dateKey: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [dateKey]: !prev[dateKey] }));
  };

  const projectMenuItems = [
    {
      key: 'all',
      label: 'All projects',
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
      label: 'Newest completed first',
      onSelect: () => setSortOrder('desc'),
    },
    {
      key: 'asc',
      label: 'Oldest completed first',
      onSelect: () => setSortOrder('asc'),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        eyebrow={todayLong}
        title="Completed"
        subtitle="Review completed tasks, or restore them to their project."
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
                  {selectedProject ? selectedProject.name : 'All projects'}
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
                  {sortOrder === 'desc' ? 'Newest completed first' : 'Oldest completed first'}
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
                    ? `${batch.selectedCount} selected`
                    : 'Done'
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
          panelTitle="Task details"
          panel={taskId ? <TaskDetailPanel taskId={taskId} onClose={close} /> : null}
        >
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_320px]">
            {/* Main completed list */}
            <div className="flex min-w-0 flex-col gap-6">
              {isPending ? (
                <ListSkeleton rows={6} />
              ) : isError ? (
                <ErrorState onRetry={() => void refetch()} />
              ) : groupedTasks.length === 0 ? (
                <EmptyState
                  title="No completed tasks yet."
                  action={
                    selectedProjectId ? (
                      <Button onClick={() => setSelectedProjectId(undefined)}>
                        Show all projects
                      </Button>
                    ) : undefined
                  }
                >
                  Completed tasks will stay here so you can review finished work or restore items to
                  your workspace.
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
                        className="hover:bg-surface-raised flex w-full items-center justify-between px-4 py-3 text-left transition-colors"
                        aria-expanded={!collapsed}
                      >
                        <div className="flex items-center gap-2">
                          <Icon
                            name={collapsed ? 'chevron-right' : 'chevron-down'}
                            size="sm"
                            className="text-ink-muted"
                          />
                          <span className="text-body text-ink font-medium">{group.label}</span>
                          <span className="text-meta text-ink-subtle ml-1 font-mono">
                            {group.tasks.length}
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

            {/* Desktop right aside: "Restore a task" panel */}
            <div className="sticky top-20 hidden lg:block">
              <Card padding="lg" className="flex flex-col gap-3">
                <h2 className="text-heading text-ink font-medium">Restore a task</h2>
                <p className="text-body text-ink-muted leading-relaxed">
                  Completed tasks stay here. Use Restore on any row to move it back to its project,
                  or use Undo right after completing it.
                </p>
                <div className="border-line text-caption text-ink-subtle flex items-center gap-1.5 border-t pt-3 font-medium">
                  <Kbd>⌘Z</Kbd>
                  <span>Undo last action</span>
                </div>
              </Card>
            </div>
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
