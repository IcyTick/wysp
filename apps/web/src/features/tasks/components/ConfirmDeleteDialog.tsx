import type { TaskDto } from '@wysp/shared';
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
  const n = task.subtasks.length;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon="delete"
      tone="danger"
      title="Delete this task?"
      description={`Delete “${task.title}”${n ? ` and its ${n} subtask${n === 1 ? '' : 's'}` : ''}? You can restore ${n ? 'them' : 'it'} with Undo in the confirmation toast.`}
      actions={
        <>
          <Button autoFocus onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              onClose();
              onConfirm();
            }}
          >
            Delete task
          </Button>
        </>
      }
    />
  );
}
