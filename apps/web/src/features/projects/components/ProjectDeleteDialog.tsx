import type { ProjectDetailDto } from '@wysp/shared';
import { Button, Dialog } from '@/shared/ui';

/** Deleting a project never deletes work: Cancel is the safe default and the dialog says where tasks go. */
export function ProjectDeleteDialog({
  project,
  open,
  busy,
  onClose,
  onConfirm,
}: {
  project: Pick<ProjectDetailDto, 'name' | 'taskCount'>;
  open: boolean;
  busy?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const n = project.taskCount;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon="delete"
      tone="danger"
      title="Delete this project?"
      description={`Delete “${project.name}”? ${n ? `Its ${n} task${n === 1 ? '' : 's'} (including completed history) will move to your Inbox.` : 'It has no tasks.'} This can’t be undone.`}
      actions={
        <>
          <Button autoFocus onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={onConfirm}
            data-testid="confirm-delete-project"
          >
            Delete project
          </Button>
        </>
      }
    />
  );
}
