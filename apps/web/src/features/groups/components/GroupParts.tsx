import { useState } from 'react';
import type { GroupDetailDto, GroupMemberDto, GroupRole, InvitationDto } from '@wysp/shared';
import { GROUP_LIMITS } from '@wysp/shared';
import { ApiError } from '@/shared/api/client';
import { formatMedium } from '@/shared/lib/dates';
import { useT } from '@/shared/lib/i18n';
import {
  Avatar,
  Badge,
  Button,
  Dialog,
  DropdownMenu,
  IconButton,
  TextArea,
  TextField,
} from '@/shared/ui';

/** Avatar, name, role (and email for admins) with the admin menu: change role · remove. */
export function MemberRow({
  member,
  meId,
  canManage,
  onChangeRole,
  onRemove,
}: {
  member: GroupMemberDto;
  meId: string;
  canManage: boolean;
  onChangeRole: (role: GroupRole) => void;
  onRemove: () => void;
}) {
  const { lang } = useT();
  const me = member.userId === meId;
  const roleText =
    member.role === 'ADMIN'
      ? lang === 'fa'
        ? 'مدیر'
        : 'Admin'
      : lang === 'fa'
        ? 'عضو'
        : 'Member';
  return (
    <li
      className="bg-surface border-line rounded-card flex items-center gap-3 border p-3"
      data-testid="member-row"
      data-user-id={member.userId}
    >
      <Avatar name={member.name} size={40} />
      <div className="min-w-0 flex-1">
        <p className="text-body text-ink truncate font-medium">
          {member.name}
          {me ? (
            <span className="text-ink-muted font-normal">
              {lang === 'fa' ? ' · شما' : ' · You'}
            </span>
          ) : null}
        </p>
        <p className="text-caption text-ink-muted truncate" data-testid="member-role">
          {roleText}
          {member.openAssignedCount
            ? lang === 'fa'
              ? ` · ${member.openAssignedCount} باز`
              : ` · ${member.openAssignedCount} open`
            : ''}
          {member.email && canManage && !me ? ` · ${member.email}` : ''}
        </p>
      </div>
      {canManage && !me ? (
        <DropdownMenu
          trigger={
            <IconButton
              icon="more"
              label={
                lang === 'fa' ? `مدیریت ${member.name}` : `Manage ${member.name}`
              }
              variant="ghost"
              tooltip={false}
              className="size-9"
            />
          }
          items={[
            {
              key: 'role',
              label:
                member.role === 'ADMIN'
                  ? lang === 'fa'
                    ? 'تبدیل به عضو'
                    : 'Make member'
                  : lang === 'fa'
                    ? 'تبدیل به مدیر'
                    : 'Make admin',
              icon: 'groups',
              onSelect: () => onChangeRole(member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN'),
            },
            {
              key: 'remove',
              label: lang === 'fa' ? 'حذف از گروه…' : 'Remove from group…',
              icon: 'delete',
              destructive: true,
              onSelect: onRemove,
            },
          ]}
        />
      ) : null}
    </li>
  );
}

export function InvitationRow({
  invitation,
  onRevoke,
}: {
  invitation: InvitationDto;
  onRevoke?: () => void;
}) {
  const { lang } = useT();
  const roleText =
    invitation.role === 'ADMIN'
      ? lang === 'fa'
        ? 'مدیر'
        : 'Admin'
      : lang === 'fa'
        ? 'عضو'
        : 'Member';
  return (
    <li
      className="bg-surface border-line rounded-card flex items-center gap-3 border p-3"
      data-testid="invitation-row"
    >
      <span
        className="bg-nav-active text-nav-active-fg flex size-10 shrink-0 items-center justify-center rounded-full"
        aria-hidden="true"
      >
        @
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-body text-ink truncate font-medium">{invitation.email}</p>
        <p className="text-caption text-ink-muted">
          {roleText} ·{' '}
          {lang === 'fa'
            ? `دعوت شده در ${formatMedium(invitation.createdAt.slice(0, 10), lang)}`
            : `invited ${formatMedium(invitation.createdAt.slice(0, 10))}`}
        </p>
      </div>
      <Badge variant="amber">{lang === 'fa' ? 'در انتظار' : 'Pending'}</Badge>
      {onRevoke ? (
        <IconButton
          icon="close"
          label={
            lang === 'fa'
              ? `لغو دعوت برای ${invitation.email}`
              : `Cancel invitation for ${invitation.email}`
          }
          variant="ghost"
          tooltip={false}
          className="size-9"
          onClick={onRevoke}
        />
      ) : null}
    </li>
  );
}

/** Confirmations for destructive group actions. Cancel is the safe default. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  busy,
  title,
  description,
  confirmLabel,
  error,
  testId,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  busy?: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  error?: string;
  testId?: string;
}) {
  const { t } = useT();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon="warning"
      tone="danger"
      title={title}
      description={error ? `${description} ${error}` : description}
      actions={
        <>
          <Button autoFocus onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={onConfirm}
            data-testid={testId ?? 'confirm-action'}
          >
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}

export function EditGroupDialog({
  group,
  open,
  onClose,
  onSave,
  saving,
  error,
}: {
  group: Pick<GroupDetailDto, 'name' | 'description'>;
  open: boolean;
  onClose: () => void;
  onSave: (v: { name: string; description: string | null }) => void;
  saving: boolean;
  error: unknown;
}) {
  const { t, lang } = useT();
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description ?? '');
  const api = error instanceof ApiError ? error : null;
  const nameError = !name.trim()
    ? lang === 'fa'
      ? 'نام گروه را وارد کنید.'
      : 'Enter a group name.'
    : (api?.fieldMessage('name') ?? undefined);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={lang === 'fa' ? 'ویرایش گروه' : 'Edit group'}
      actions={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            variant="primary"
            loading={saving}
            disabled={!name.trim()}
            onClick={() => onSave({ name: name.trim(), description: description.trim() || null })}
            data-testid="save-group"
          >
            {lang === 'fa' ? 'ذخیره تغییرات' : 'Save changes'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <TextField
          label={lang === 'fa' ? 'نام گروه' : 'Group name'}
          required
          value={name}
          maxLength={GROUP_LIMITS.nameMax}
          onChange={(e) => setName(e.target.value)}
          error={nameError}
        />
        <TextArea
          label={lang === 'fa' ? 'توضیحات' : 'Description'}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          error={api?.fieldMessage('description')}
        />
      </div>
    </Dialog>
  );
}
