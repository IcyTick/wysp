import { Link } from 'react-router';
import type { ProjectListItemDto, TaskDto } from '@wysp/shared';
import { toPersianDigits } from '@/shared/lib/dates';
import { Badge, Button } from '@/shared/ui';
import { TaskRow } from '@/features/tasks/components/TaskRow';
import type { useTaskActions } from '@/features/tasks/hooks/useTaskActions';
import { cn } from '@/shared/lib/cn';
import { useT } from '@/shared/lib/i18n';
import { swatchBg } from '../lib/colors';

/**
 * One project on the Projects screen: heading, description, its next open tasks, and an Edit button.
 * Desktop: open sections separated by whitespace. Mobile: each project is a card.
 */
export function ProjectSection({
  project,
  today,
  canEdit,
  actions,
  onOpenTask,
  onEdit,
}: {
  project: ProjectListItemDto;
  today: string;
  canEdit: boolean;
  actions: ReturnType<typeof useTaskActions>;
  onOpenTask: (task: TaskDto) => void;
  onEdit: () => void;
}) {
  const { lang } = useT();
  const more = project.openTaskCount - project.previewTasks.length;
  return (
    <section
      data-testid="project-section"
      data-project-id={project.id}
      className={cn(
        'mt-8 first:mt-0',
        'max-md:bg-surface max-md:border-line max-md:rounded-card max-md:border max-md:p-4',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-heading flex flex-wrap items-center gap-2 font-medium">
            <span
              className={`size-2.5 shrink-0 rounded-full ${swatchBg[project.color]}`}
              aria-hidden="true"
            />
            <Link
              to={`/projects/${project.id}`}
              className="text-ink hover:text-link rounded-chip break-words"
              data-testid="project-link"
            >
              {project.name}
            </Link>
            {project.status === 'ARCHIVED' ? (
              <Badge icon="folder">{lang === 'fa' ? 'آرشیو شده' : 'Archived'}</Badge>
            ) : null}
          </h2>
          {project.description ? (
            <p className="text-body text-ink-muted mt-1.5 break-words">{project.description}</p>
          ) : null}
          {project.taskCount ? (
            <p className="text-caption text-ink-subtle mt-1.5">
              {lang === 'fa'
                ? `${toPersianDigits(project.doneCount)} از ${toPersianDigits(project.taskCount)} وظیفه انجام شده`
                : `${project.doneCount} of ${project.taskCount} tasks complete`}
            </p>
          ) : null}
        </div>
        {canEdit ? (
          <Button className="shrink-0" onClick={onEdit} data-testid="project-edit">
            {lang === 'fa' ? 'ویرایش پروژه' : 'Edit project'}
          </Button>
        ) : null}
      </div>
      {project.previewTasks.length ? (
        <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
          {project.previewTasks.map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              today={today}
              context="today"
              onOpen={() => onOpenTask(t)}
              actions={actions}
            />
          ))}
        </ul>
      ) : project.taskCount === 0 ? (
        <p className="text-body text-ink-muted mt-3">
          {lang === 'fa'
            ? 'هنوز وظیفه‌ای وجود ندارد. اولین وظیفه را از جزئیات پروژه اضافه کنید.'
            : 'No tasks yet. Add the first task from Project Details.'}
        </p>
      ) : (
        <p className="text-body text-ink-muted mt-3">
          {lang === 'fa'
            ? 'وظیفه‌ای باز نیست. تمام وظایف انجام شده‌اند.'
            : 'Nothing open. Every task here is complete.'}
        </p>
      )}
      {more > 0 ? (
        <Link
          to={`/projects/${project.id}`}
          className="text-meta text-link rounded-chip mt-3 inline-block font-medium hover:underline"
        >
          {lang === 'fa'
            ? `مشاهده همه ${toPersianDigits(project.openTaskCount)} وظیفه باز`
            : `View all ${project.openTaskCount} open tasks`}
        </Link>
      ) : null}
    </section>
  );
}
