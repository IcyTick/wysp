import type { ProjectDetailDto } from '@wysp/shared';
import { Button, Dialog } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';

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
  const { t, lang } = useT();
  const n = project.taskCount;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon="delete"
      tone="danger"
      title={lang === 'fa' ? 'حذف این پروژه؟' : 'Delete this project?'}
      description={
        lang === 'fa'
          ? `پروژه «${project.name}» حذف شود؟ ${n ? `${n} وظیفه آن (از جمله سابقه کارهای تکمیل‌شده) به صندوق ورودی منتقل می‌شوند.` : 'این پروژه هیچ وظیفه‌ای ندارد.'} این اقدام غیرقابل بازگشت است.`
          : `Delete “${project.name}”? ${n ? `Its ${n} task${n === 1 ? '' : 's'} (including completed history) will move to your Inbox.` : 'It has no tasks.'} This can’t be undone.`
      }
      actions={
        <>
          <Button autoFocus onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={onConfirm}
            data-testid="confirm-delete-project"
          >
            {lang === 'fa' ? 'حذف پروژه' : 'Delete project'}
          </Button>
        </>
      }
    />
  );
}
