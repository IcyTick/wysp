import { useState } from 'react';
import type { GroupDetailDto, GroupMemberDto, GroupRole, InvitationDto } from '@wysp/shared';
import { GROUP_LIMITS } from '@wysp/shared';
import { ApiError } from '@/shared/api/client';
import { ROLE_LABEL } from '../lib/roles';
import { formatMedium } from '@/shared/lib/dates';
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
  const me = member.userId === meId;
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
          {me ? <span className="text-ink-muted font-normal"> · You</span> : null}
        </p>
        <p className="text-caption text-ink-muted truncate" data-testid="member-role">
          {ROLE_LABEL[member.role]}
          {member.openAssignedCount ? ` · ${member.openAssignedCount} open` : ''}
          {member.email && canManage && !me ? ` · ${member.email}` : ''}
        </p>
      </div>
      {canManage && !me ? (
        <DropdownMenu
          trigger={
            <IconButton
              icon="more"
              label={`Manage ${member.name}`}
              variant="ghost"
              tooltip={false}
              className="size-9"
            />
          }
          items={[
            {
              key: 'role',
              label: member.role === 'ADMIN' ? 'Make member' : 'Make admin',
              icon: 'groups',
              onSelect: () => onChangeRole(member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN'),
            },
            {
              key: 'remove',
              label: 'Remove from group…',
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
          {ROLE_LABEL[invitation.role]} · invited {formatMedium(invitation.createdAt.slice(0, 10))}
        </p>
      </div>
      <Badge variant="amber">Pending</Badge>
      {onRevoke ? (
        <IconButton
          icon="close"
          label={`Cancel invitation for ${invitation.email}`}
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
            Cancel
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
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description ?? '');
  const api = error instanceof ApiError ? error : null;
  const nameError = !name.trim() ? 'Enter a group name.' : (api?.fieldMessage('name') ?? undefined);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit group"
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            loading={saving}
            disabled={!name.trim()}
            onClick={() => onSave({ name: name.trim(), description: description.trim() || null })}
            data-testid="save-group"
          >
            Save changes
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <TextField
          label="Group name"
          required
          value={name}
          maxLength={GROUP_LIMITS.nameMax}
          onChange={(e) => setName(e.target.value)}
          error={nameError}
        />
        <TextArea
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          error={api?.fieldMessage('description')}
        />
      </div>
    </Dialog>
  );
}
