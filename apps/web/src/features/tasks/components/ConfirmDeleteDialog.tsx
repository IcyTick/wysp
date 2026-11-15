import type { TaskDto } from '@wysp/shared';
import { useT } from '@/shared/lib/i18n';
import { Button, Dialog } from '@/shared/ui';

/** Destructive confirmation: Cancel is the safe default and gets focus; restoring is via the Undo toast. */
export function ConfirmDeleteDialog({
  task,
  open,
  onClose,
  onConfirm,
}: {
  task: Pick<TaskDto, 'title' | 'subtasks'>;
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t, lang } = useT();
  const n = task.subtasks.length;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon="delete"
      tone="danger"
      title={lang === 'fa' ? 'حذف این وظیفه؟' : 'Delete this task?'}
      description={
        lang === 'fa'
          ? `وظیفه «${task.title}»${n ? ` به همراه ${n} زیروظیفه آن` : ''} حذف شود؟ می‌توانید با زدن دکمه واگرد در پیام بعد از حذف، آن را بازگردانید.`
          : `Delete “${task.title}”${n ? ` and its ${n} subtask${n === 1 ? '' : 's'}` : ''}? You can restore ${n ? 'them' : 'it'} with Undo in the confirmation toast.`
      }
      actions={
        <>
          <Button autoFocus onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              onClose();
              onConfirm();
            }}
          >
            {lang === 'fa' ? 'حذف وظیفه' : 'Delete task'}
          </Button>
        </>
      }
    />
  );
}
