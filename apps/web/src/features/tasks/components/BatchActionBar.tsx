import { useMemo, useState } from 'react';
import { PRIORITY, TASK_STATUS, type Priority, type TaskDto, type TaskStatus } from '@wysp/shared';
import { cn } from '@/shared/lib/cn';
import { Button, Dialog, DropdownMenu, IconButton } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
import { useProjects } from '../hooks/queries';
import { useBatchTaskActions } from '../hooks/useBatchTaskActions';
import { PRIORITY_COLOR, getPriorityLabel, getStatusLabel, isDone } from '../lib/display';

interface Props {
  selectedTasks: TaskDto[];
  onClearSelection: () => void;
  groupId?: string;
  className?: string;
}

export function BatchActionBar({ selectedTasks, onClearSelection, groupId, className }: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { t, language } = useT();
  const batch = useBatchTaskActions();
  const projectsData = useProjects('ACTIVE', groupId).data;
  const projects = useMemo(() => projectsData ?? [], [projectsData]);

  const count = selectedTasks.length;
  if (count === 0) return null;

  const allDone = selectedTasks.every(isDone);

  const projectItems = [
    {
      key: 'inbox',
      label: language === 'fa' ? 'صندوق ورودی (بدون پروژه)' : 'Inbox (no project)',
      icon: 'inbox' as const,
      onSelect: () => batch.moveToProject(selectedTasks, null, t('inbox', 'Inbox')),
    },
    ...projects.map((p) => ({
      key: p.id,
      label: p.name,
      icon: 'folder' as const,
      onSelect: () => batch.moveToProject(selectedTasks, p.id, p.name),
    })),
  ];

  const statusItems = (TASK_STATUS as readonly TaskStatus[]).map((s) => ({
    key: s,
    label: getStatusLabel(s, language),
    onSelect: () => batch.setStatus(selectedTasks, s),
  }));

  const priorityItems = (PRIORITY as readonly Priority[]).map((p) => ({
    key: p,
    label: getPriorityLabel(p, language),
    icon: 'flag' as const,
    iconClassName: PRIORITY_COLOR[p],
    onSelect: () => batch.setPriority(selectedTasks, p),
  }));

  const postponeItems = [
    {
      key: '1d',
      label: language === 'fa' ? 'به تعویق انداختن ۱ روز (+1d)' : 'Postpone 1 day (+1d)',
      icon: 'calendar' as const,
      onSelect: () => batch.postpone(selectedTasks, 1),
    },
    {
      key: '2d',
      label: language === 'fa' ? 'به تعویق انداختن ۲ روز (+2d)' : 'Postpone 2 days (+2d)',
      icon: 'calendar' as const,
      onSelect: () => batch.postpone(selectedTasks, 2),
    },
    {
      key: '1w',
      label: language === 'fa' ? 'به تعویق انداختن ۱ هفته (+7d)' : 'Postpone 1 week (+7d)',
      icon: 'calendar' as const,
      onSelect: () => batch.postpone(selectedTasks, 7),
    },
  ];

  return (
    <>
      <div
        data-testid="batch-action-bar"
        role="region"
        aria-label="Batch actions"
        className={cn(
          'bg-surface/95 border-line fixed bottom-6 left-1/2 z-50 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 rounded-2xl border px-3 py-2 shadow-2xl backdrop-blur-md max-md:bottom-20',
          className,
        )}
      >
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          {/* Left: count */}
          <div className="flex shrink-0 items-center">
            <span className="bg-primary/15 text-primary rounded-chip whitespace-nowrap px-2.5 py-1 text-xs font-semibold">
              {count} {t('selectedCount', 'selected')}
            </span>
          </div>

          {/* Right / Center: actions (no scroll) */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            {/* Mark Done / Not done */}
            <Button
              className="h-8 px-2 text-xs font-medium sm:px-2.5"
              variant="secondary"
              leadingIcon={allDone ? 'retry' : 'check'}
              disabled={batch.isProcessing}
              onClick={() => batch.markDone(selectedTasks, !allDone)}
              title={
                allDone
                  ? language === 'fa'
                    ? 'علامت به عنوان انجام‌نشده'
                    : 'Mark as not done'
                  : language === 'fa'
                    ? 'علامت به عنوان انجام‌شده'
                    : 'Mark as done'
              }
            >
              <span className="hidden sm:inline">{allDone ? t('restore', 'Restore') : t('done', 'Done')}</span>
            </Button>

            {/* Postpone */}
            <DropdownMenu
              side="top"
              align="start"
              trigger={
                <Button
                  className="h-8 px-2 text-xs font-medium sm:px-2.5"
                  variant="secondary"
                  leadingIcon="calendar"
                  disabled={batch.isProcessing}
                  title={t('postpone', 'Postpone due date')}
                >
                  <span className="hidden sm:inline">{t('postpone', 'Postpone')}</span>
                </Button>
              }
              items={postponeItems}
            />

            {/* Status */}
            <DropdownMenu
              side="top"
              align="start"
              trigger={
                <Button
                  className="h-8 px-2 text-xs font-medium sm:px-2.5"
                  variant="secondary"
                  leadingIcon="clock"
                  disabled={batch.isProcessing}
                  title={t('status', 'Change status')}
                >
                  <span className="hidden md:inline">{t('status', 'Status')}</span>
                </Button>
              }
              items={statusItems}
            />

            {/* Priority */}
            <DropdownMenu
              side="top"
              align="start"
              trigger={
                <Button
                  className="h-8 px-2 text-xs font-medium sm:px-2.5"
                  variant="secondary"
                  leadingIcon="flag"
                  disabled={batch.isProcessing}
                  title={t('priority', 'Change priority')}
                >
                  <span className="hidden md:inline">{t('priority', 'Priority')}</span>
                </Button>
              }
              items={priorityItems}
            />

            {/* Move to project */}
            <DropdownMenu
              side="top"
              align="end"
              trigger={
                <Button
                  className="h-8 px-2 text-xs font-medium sm:px-2.5"
                  variant="secondary"
                  leadingIcon="folder"
                  disabled={batch.isProcessing}
                  title={t('move', 'Move to project')}
                >
                  <span className="hidden lg:inline">{t('move', 'Move')}</span>
                </Button>
              }
              items={projectItems}
            />

            {/* Delete */}
            <Button
              className="h-8 px-2 text-xs font-medium sm:px-2.5"
              variant="danger"
              leadingIcon="delete"
              disabled={batch.isProcessing}
              onClick={() => setConfirmDelete(true)}
              title={t('delete', 'Delete selected tasks')}
            >
              <span className="hidden sm:inline">{t('delete', 'Delete')}</span>
            </Button>

            {/* Clear Selection (X) */}
            <IconButton
              icon="close"
              label={t('cancelSelect', 'Clear selection')}
              variant="ghost"
              className="-mr-1 size-8 shrink-0"
              onClick={onClearSelection}
            />
          </div>
        </div>
      </div>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        icon="delete"
        tone="danger"
        title={
          language === 'fa'
            ? `حذف ${count} وظیفه؟`
            : `Delete ${count} ${count === 1 ? 'task' : 'tasks'}?`
        }
        description={
          language === 'fa'
            ? `آیا از حذف این ${count} وظیفه اطمینان دارید؟ تمام وظایف انتخاب شده حذف خواهند شد.`
            : `Are you sure you want to delete ${count === 1 ? 'this task' : `these ${count} tasks`}? You can restore ${count === 1 ? 'it' : 'them'} with Undo in the confirmation toast.`
        }
        actions={
          <>
            <Button autoFocus onClick={() => setConfirmDelete(false)}>
              {t('cancel', 'Cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                await batch.deleteTasks(selectedTasks, onClearSelection);
                setConfirmDelete(false);
              }}
            >
              {language === 'fa' ? `حذف ${count} وظیفه` : `Delete ${count === 1 ? 'task' : `${count} tasks`}`}
            </Button>
          </>
        }
      />
    </>
  );
}
