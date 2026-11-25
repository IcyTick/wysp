/**
 * Single source of truth for URLs. See docs/routes.md for the rationale and screen mapping.
 * Overlay/panel state that is NOT a page lives in search params, not in the path:
 *   ?task=:id          task details panel (desktop) / sheet (mobile) on any task list page
 *   ?view=list|calendar&date=YYYY-MM-DD   Upcoming
 *   ?q=                Search
 */
export const paths = {
  // Entry & authentication (AuthLayout)
  welcome: '/welcome',
  signUp: '/signup',
  logIn: '/login',
  forgotPassword: '/forgot-password',
  forgotPasswordSent: '/forgot-password/sent',

  // Workspace (AppShellLayout)
  root: '/',
  inbox: '/inbox',
  today: '/today',
  tasks: '/tasks',
  upcoming: '/tasks',
  completed: '/completed',
  search: '/search',
  more: '/more',

  taskNew: '/tasks/new',
  taskEdit: (taskId = ':taskId') => `/tasks/${taskId}/edit`,

  projects: '/projects',
  projectNew: '/projects/new',
  project: (projectId = ':projectId') => `/projects/${projectId}`,
  projectEdit: (projectId = ':projectId') => `/projects/${projectId}/edit`,

  groups: '/groups',
  groupNew: '/groups/new',
  group: (groupId = ':groupId') => `/groups/${groupId}`,
  groupInvite: (groupId = ':groupId') => `/groups/${groupId}/invite`,

  invitation: (token = ':token') => `/invitations/${token}`,

  settings: '/settings',
  settingsProfile: '/settings/profile',
  settingsNotifications: '/settings/notifications',
} as const;
