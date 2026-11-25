import type { TaskDto } from '@wysp/shared';
import { useT } from '@/shared/lib/i18n';
import { Button, Dialog } from '@/shared/ui';

/** Destructive confirmation: Cancel is the safe default and gets focus; Undo is unavailable in v0.2. */
export function ConfirmDeleteDialog({
  task,
  open,
  onClose,
  onConfirm,
}: {
  task: Pick<TaskDto, 'title'>;
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t, lang } = useT();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon="delete"
      tone="danger"
      title={lang === 'fa' ? 'حذف این وظیفه؟' : 'Delete this task?'}
      description={
        lang === 'fa'
          ? `آیا از حذف وظیفه «${task.title}» اطمینان دارید؟ این عمل قابل بازگشت نیست.`
          : `Are you sure you want to delete “${task.title}”? This action cannot be undone.`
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
