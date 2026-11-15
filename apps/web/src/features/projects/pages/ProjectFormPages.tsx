import { useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { BackLink, PageContainer, PageHeader } from '@/layouts';
import { ApiError } from '@/shared/api/client';
import { Button, ErrorState, Skeleton, useToast } from '@/shared/ui';
import { useGroups } from '@/features/groups/hooks/queries';
import { useT } from '@/shared/lib/i18n';
import { ProjectDeleteDialog } from '../components/ProjectDeleteDialog';
import { ProjectForm } from '../components/ProjectForm';
import { emptyProject, projectToValues } from '../lib/form';
import { useCreateProject, useDeleteProject, useProject, useUpdateProject } from '../hooks/queries';

/** Only same-app paths are honoured for ?from= (no open redirects). */
const safeFrom = (f: string | null, fallback: string) =>
  f && f.startsWith('/') && !f.startsWith('//') ? f : fallback;
const getBackLabel = (to: string, lang: string) =>
  to.startsWith('/groups')
    ? lang === 'fa'
      ? 'گروه‌ها'
      : 'Groups'
    : to.match(/^\/projects\/[^/]+/)
      ? lang === 'fa'
        ? 'پروژه'
        : 'Project'
      : lang === 'fa'
        ? 'پروژه‌ها'
        : 'Projects';

export function AddProjectPage() {
  const { lang } = useT();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const create = useCreateProject();
  const groups = useGroups();
  const from = safeFrom(sp.get('from'), '/projects');
  const adminGroups = (groups.data ?? []).filter((g) => !g.isPersonal && g.role === 'ADMIN');
  const workspaces = [
    { id: '', name: lang === 'fa' ? 'فضای کاری شخصی' : 'Personal workspace' },
    ...adminGroups.map((g) => ({ id: g.id, name: g.name })),
  ];
  const wanted = sp.get('groupId') ?? '';
  const [initial] = useState(() => emptyProject({ groupId: wanted }));

  return (
    <PageContainer className="md:max-w-4xl lg:max-w-5xl">
      <BackLink to={from} label={getBackLabel(from, lang)} />
      <PageHeader
        eyebrow={lang === 'fa' ? 'پروژه‌ها · فضای کاری شخصی' : 'Projects · Personal workspace'}
        title={lang === 'fa' ? 'افزودن پروژه' : 'Add project'}
        subtitle={
          lang === 'fa'
            ? 'مکانی برای وظایفی که به هم تعلق دارند.'
            : 'A home for the tasks that belong together.'
        }
      />
      <div className="mt-8">
        <ProjectForm
          mode="add"
          initial={initial}
          workspaces={workspaces}
          submitting={create.isPending}
          serverError={create.error}
          onCancel={() => nav(from)}
          onSubmit={async (v) => {
            const p = await create.mutateAsync({
              name: v.name.trim(),
              description: v.description.trim() || null,
              color: v.color,
              status: v.status,
              groupId: v.groupId || undefined,
            });
            return () => {
              toast.show({
                title: lang === 'fa' ? 'پروژه افزوده شد' : 'Project added',
                description:
                  lang === 'fa'
                    ? `پروژه «${p.name}» آماده اولین وظیفه خود است.`
                    : `${p.name} is ready for its first task.`,
              });
              nav(from, {
                state: {
                  notice: {
                    title: lang === 'fa' ? 'پروژه افزوده شد' : 'Project added',
                    body:
                      lang === 'fa'
                        ? `پروژه «${p.name}» آماده اولین وظیفه خود است.`
                        : `${p.name} is ready for its first task.`,
                  },
                },
              });
            };
          }}
        />
      </div>
    </PageContainer>
  );
}

export function EditProjectPage() {
  const { lang } = useT();
  const { projectId = '' } = useParams();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const from = safeFrom(sp.get('from'), `/projects/${projectId}`);
  const { data: project, isPending, isError, error, refetch } = useProject(projectId);
  const update = useUpdateProject();
  const remove = useDeleteProject();
  const [confirm, setConfirm] = useState(false);
  const leaving = useRef(false);

  if (isPending) {
    return (
      <PageContainer aria-busy="true" className="md:max-w-4xl">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-4 h-10 w-64" />
        <Skeleton className="mt-8 h-12 w-full" />
        <Skeleton className="mt-5 h-28 w-full" />
      </PageContainer>
    );
  }
  if (isError || !project) {
    const gone = error instanceof ApiError && error.status === 404;
    return (
      <PageContainer>
        <ErrorState
          title={
            gone
              ? lang === 'fa'
                ? 'پروژه مورد نظر پیدا نشد.'
                : 'We couldn’t find that project.'
              : lang === 'fa'
                ? 'بارگیری این پروژه امکان‌پذیر نبود.'
                : 'Couldn’t load this project.'
          }
          message={
            gone
              ? lang === 'fa'
                ? 'ممکن است حذف شده باشد.'
                : 'It may have been deleted.'
              : undefined
          }
          onRetry={gone ? () => nav('/projects') : () => void refetch()}
        />
        {gone ? (
          <Button className="mt-4" onClick={() => nav('/projects')}>
            {lang === 'fa' ? 'بازگشت به پروژه‌ها' : 'Back to Projects'}
          </Button>
        ) : null}
      </PageContainer>
    );
  }

  return (
    <PageContainer className="md:max-w-4xl lg:max-w-5xl">
      <BackLink to={from} label={getBackLabel(from, lang)} />
      <PageHeader
        eyebrow={lang === 'fa' ? 'پروژه‌ها · ویرایش' : 'Projects · Edit'}
        title={lang === 'fa' ? 'ویرایش پروژه' : 'Edit project'}
        subtitle={
          lang === 'fa'
            ? 'جزئیات را به‌روز کنید یا پس از اتمام کار، پروژه را آرشیو کنید.'
            : 'Update the details, or archive it when the work is done.'
        }
      />
      <div className="mt-8">
        <ProjectForm
          key={project.updatedAt}
          mode="edit"
          initial={projectToValues(project)}
          project={project}
          workspaces={[{ id: project.groupId, name: lang === 'fa' ? 'این فضای کاری' : 'This workspace' }]}
          submitting={update.isPending}
          serverError={update.error}
          onCancel={() => nav(from)}
          onDelete={() => setConfirm(true)}
          bypassRef={leaving}
          onSubmit={async (v) => {
            await update.mutateAsync({
              id: project.id,
              input: {
                name: v.name.trim(),
                description: v.description.trim() || null,
                color: v.color,
                status: v.status,
              },
            });
            return () => {
              toast.show({
                title: lang === 'fa' ? 'تغییرات ذخیره شد' : 'Changes saved',
                description:
                  lang === 'fa'
                    ? `پروژه «${v.name.trim()}» به‌روزرسانی شد.`
                    : `${v.name.trim()} was updated.`,
              });
              nav(from, {
                state: {
                  notice: {
                    title: lang === 'fa' ? 'تغییرات ذخیره شد' : 'Changes saved',
                    body:
                      lang === 'fa'
                        ? `پروژه «${v.name.trim()}» به‌روزرسانی شد.`
                        : `${v.name.trim()} was updated.`,
                  },
                },
              });
            };
          }}
        />
      </div>
      <ProjectDeleteDialog
        project={project}
        open={confirm}
        busy={remove.isPending}
        onClose={() => setConfirm(false)}
        onConfirm={() =>
          remove.mutate(project.id, {
            onSuccess: (r) => {
              setConfirm(false);
              leaving.current = true;
              nav('/projects', {
                replace: true,
                state: {
                  notice: {
                    title: lang === 'fa' ? 'پروژه حذف شد' : 'Project deleted',
                    body:
                      lang === 'fa'
                        ? `پروژه «${project.name}» حذف شد. ${r.movedToInbox} وظیفه به صندوق ورودی منتقل شد.`
                        : `${project.name} was deleted. ${r.movedToInbox} task${r.movedToInbox === 1 ? '' : 's'} moved to your Inbox.`,
                  },
                },
              });
            },
            onError: (e) => {
              setConfirm(false);
              toast.show({
                tone: 'error',
                title: lang === 'fa' ? 'حذف پروژه ناموفق بود' : 'Couldn’t delete the project',
                description: e instanceof ApiError ? e.message : undefined,
              });
            },
          })
        }
      />
    </PageContainer>
  );
}
