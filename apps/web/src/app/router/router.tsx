import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { AppShellLayout } from '@/layouts/AppShellLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { RedirectIfAuthed, RequireAuth } from '@/features/auth/components/RequireAuth';
import type { RouteHandle } from './handle';
import { paths } from './paths';

const h = (
  title: string,
  nav?: string,
  extra: Partial<RouteHandle> = {},
): { handle: RouteHandle } => ({ handle: { title, nav, ...extra } });

const workspaceRoutes: RouteObject[] = [
  { path: paths.root, element: <Navigate to={paths.today} replace /> },
  {
    path: paths.inbox,
    lazy: () =>
      import('@/features/tasks/pages/InboxPage').then((m) => ({ Component: m.InboxPage })),
    ...h('Inbox', 'inbox'),
  },
  {
    path: paths.today,
    lazy: () =>
      import('@/features/tasks/pages/TodayPage').then((m) => ({ Component: m.TodayPage })),
    ...h('Today', 'today'),
  },
  {
    path: paths.tasks,
    lazy: () =>
      import('@/features/tasks/pages/UpcomingPage').then((m) => ({ Component: m.TasksPage })),
    ...h('Tasks', 'tasks'),
  },
  { path: '/upcoming', element: <Navigate to={paths.tasks} replace /> },
  {
    path: paths.taskNew,
    lazy: () =>
      import('@/features/tasks/pages/TaskFormPages').then((m) => ({ Component: m.AddTaskPage })),
    ...h('Add task', 'today', { immersive: true }),
  },
  {
    path: paths.taskEdit(),
    lazy: () =>
      import('@/features/tasks/pages/TaskFormPages').then((m) => ({ Component: m.EditTaskPage })),
    ...h('Edit task', 'today', { immersive: true }),
  },
  {
    path: paths.projects,
    lazy: () =>
      import('@/features/projects/pages/ProjectsPage').then((m) => ({
        Component: m.ProjectsPage,
      })),
    ...h('Projects', 'projects'),
  },
  {
    path: paths.projectNew,
    lazy: () =>
      import('@/features/projects/pages/ProjectFormPages').then((m) => ({
        Component: m.AddProjectPage,
      })),
    ...h('Add project', 'projects', { immersive: true }),
  },
  {
    path: paths.project(),
    lazy: () =>
      import('@/features/projects/pages/ProjectDetailPage').then((m) => ({
        Component: m.ProjectDetailPage,
      })),
    ...h('Project', 'projects'),
  },
  {
    path: paths.projectEdit(),
    lazy: () =>
      import('@/features/projects/pages/ProjectFormPages').then((m) => ({
        Component: m.EditProjectPage,
      })),
    ...h('Edit project', 'projects', { immersive: true }),
  },
  {
    path: paths.groups,
    lazy: () =>
      import('@/features/groups/pages/GroupsPage').then((m) => ({ Component: m.GroupsPage })),
    ...h('Groups', 'groups'),
  },
  {
    path: paths.groupNew,
    lazy: () =>
      import('@/features/groups/pages/CreateGroupPage').then((m) => ({
        Component: m.CreateGroupPage,
      })),
    ...h('Create group', 'groups', { immersive: true }),
  },
  {
    path: paths.group(),
    lazy: () =>
      import('@/features/groups/pages/GroupsPage').then((m) => ({ Component: m.GroupsPage })),
    ...h('Group', 'groups'),
  },
  {
    path: paths.groupInvite(),
    lazy: () =>
      import('@/features/groups/pages/InviteMembersPage').then((m) => ({
        Component: m.InviteMembersPage,
      })),
    ...h('Invite members', 'groups', { immersive: true }),
  },
  {
    path: paths.invitation(),
    lazy: () =>
      import('@/features/groups/pages/AcceptInvitationPage').then((m) => ({
        Component: m.AcceptInvitationPage,
      })),
    ...h('Invitation', 'groups'),
  },
  {
    path: paths.completed,
    lazy: () =>
      import('@/features/completed/pages/CompletedPage').then((m) => ({
        Component: m.CompletedPage,
      })),
    ...h('Completed', 'completed'),
  },
  {
    path: paths.search,
    lazy: () =>
      import('@/features/search/pages/SearchPage').then((m) => ({ Component: m.SearchPage })),
    ...h('Search', 'search'),
  },
  {
    path: paths.more,
    lazy: () => import('@/features/more/pages/MorePage').then((m) => ({ Component: m.MorePage })),
    ...h('More', 'more'),
  },
  {
    path: paths.settings,
    lazy: () =>
      import('@/features/settings/pages/SettingsPage').then((m) => ({
        Component: m.SettingsPage,
      })),
    ...h('Settings', 'settings'),
  },
  {
    path: paths.settingsProfile,
    lazy: () =>
      import('@/features/settings/pages/EditProfilePage').then((m) => ({
        Component: m.EditProfilePage,
      })),
    ...h('Edit profile', 'settings', { immersive: true }),
  },
  {
    path: paths.settingsNotifications,
    lazy: () =>
      import('@/features/settings/pages/NotificationsPage').then((m) => ({
        Component: m.NotificationsPage,
      })),
    ...h('Notifications', 'settings', { immersive: true }),
  },
  { path: '*', element: <Navigate to={paths.today} replace /> },
];

export const router = createBrowserRouter([
  {
    element: <AuthLayout />,
    children: [
      {
        element: <RedirectIfAuthed />,
        children: [
          {
            path: paths.signUp,
            lazy: () =>
              import('@/features/auth/pages/SignUpPage').then((m) => ({ Component: m.SignUpPage })),
            ...h('Sign up'),
          },
          {
            path: paths.logIn,
            lazy: () =>
              import('@/features/auth/pages/LoginPage').then((m) => ({ Component: m.LoginPage })),
            ...h('Log in'),
          },
        ],
      },
      {
        path: paths.welcome,
        lazy: () =>
          import('@/features/onboarding/pages/WelcomePage').then((m) => ({
            Component: m.WelcomePage,
          })),
        ...h('Welcome'),
      },
      {
        path: paths.forgotPassword,
        lazy: () =>
          import('@/features/auth/pages/ForgotPasswordPage').then((m) => ({
            Component: m.ForgotPasswordPage,
          })),
        ...h('Reset password'),
      },
      {
        path: paths.forgotPasswordSent,
        lazy: () =>
          import('@/features/auth/pages/ForgotPasswordSentPage').then((m) => ({
            Component: m.ForgotPasswordSentPage,
          })),
        ...h('Check your inbox'),
      },
    ],
  },
  {
    element: <RequireAuth />,
    children: [{ element: <AppShellLayout />, children: workspaceRoutes }],
  },
  // Dev-only component gallery used to verify the design system (not a product screen).
  ...(import.meta.env.DEV
    ? [
        {
          path: '/_design',
          lazy: async () => ({
            Component: (await import('@/app/dev/DesignSystemPage')).DesignSystemPage,
          }),
        } satisfies RouteObject,
      ]
    : []),
]);
