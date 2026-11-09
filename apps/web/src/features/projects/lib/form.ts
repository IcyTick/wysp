import type { ProjectColor, ProjectDetailDto, ProjectStatus } from '@wysp/shared';

export interface ProjectFormValues {
  name: string;
  description: string;
  /** '' = personal workspace */
  groupId: string;
  status: ProjectStatus;
  color: ProjectColor;
}
export const emptyProject = (over: Partial<ProjectFormValues> = {}): ProjectFormValues => ({
  name: '',
  description: '',
  groupId: '',
  status: 'ACTIVE',
  color: 'LAVENDER',
  ...over,
});
export const projectToValues = (p: ProjectDetailDto): ProjectFormValues => ({
  name: p.name,
  description: p.description ?? '',
  groupId: p.groupId,
  status: p.status,
  color: p.color,
});
