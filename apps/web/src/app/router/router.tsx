import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { PagePlaceholder } from '@/layouts';
import { AppShellLayout } from '@/layouts/AppShellLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { RedirectIfAuthed, RequireAuth } from '@/features/auth/components/RequireAuth';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { SignUpPage } from '@/features/auth/pages/SignUpPage';
import { AcceptInvitationPage } from '@/features/groups/pages/AcceptInvitationPage';
import { CreateGroupPage } from '@/features/groups/pages/CreateGroupPage';
import { GroupsPage } from '@/features/groups/pages/GroupsPage';
import { InviteMembersPage } from '@/features/groups/pages/InviteMembersPage';
import { ProjectDetailPage } from '@/features/projects/pages/ProjectDetailPage';
import { AddProjectPage, EditProjectPage } from '@/features/projects/pages/ProjectFormPages';
import { ProjectsPage } from '@/features/projects/pages/ProjectsPage';
import { InboxPage } from '@/features/tasks/pages/InboxPage';
import { AddTaskPage, EditTaskPage } from '@/features/tasks/pages/TaskFormPages';
import { TodayPage } from '@/features/tasks/pages/TodayPage';
import { UpcomingPage } from '@/features/tasks/pages/UpcomingPage';
import type { RouteHandle } from './handle';
import { paths } from './paths';

const page = (title: string, screen: string, subtitle?: string) => (
  <PagePlaceholder title={title} screen={screen} subtitle={subtitle} />
);
const authPage = (title: string, screen: string) => (
  <div className="w-full max-w-sm text-center">
    <h1 className="text-display text-ink font-medium">{title}</h1>
    <p className="text-body text-ink-muted mt-3">Placeholder · {screen}</p>
  </div>
);
const h = (
  title: string,
  nav?: string,
  extra: Partial<RouteHandle> = {},
): { handle: RouteHandle } => ({ handle: { title, nav, ...extra } });

/** Built: Inbox, Today, Upcoming, Add/Edit task, Projects (4 pages), Groups (4 pages). Others are placeholders. */
const workspaceRoutes: RouteObject[] = [
  { path: paths.root, element: <Navigate to={paths.today} replace /> },
  { path: paths.inbox, element: <InboxPage />, ...h('Inbox', 'inbox') },
  { path: paths.today, element: <TodayPage />, ...h('Today', 'today') },
  { path: paths.upcoming, element: <UpcomingPage />, ...h('Upcoming', 'upcoming') },
  { path: paths.taskNew, element: <AddTaskPage />, ...h('Add task', 'today', { immersive: true }) },
  {
    path: paths.taskEdit(),
    element: <EditTaskPage />,
    ...h('Edit task', 'today', { immersive: true }),
  },
  { path: paths.projects, element: <ProjectsPage />, ...h('Projects', 'projects') },
  {
    path: paths.projectNew,
    element: <AddProjectPage />,
    ...h('Add project', 'projects', { immersive: true }),
  },
  { path: paths.project(), element: <ProjectDetailPage />, ...h('Project', 'projects') },
  {
    path: paths.projectEdit(),
    element: <EditProjectPage />,
    ...h('Edit project', 'projects', { immersive: true }),
  },
  { path: paths.groups, element: <GroupsPage />, ...h('Groups', 'groups') },
  {
    path: paths.groupNew,
    element: <CreateGroupPage />,
    ...h('Create group', 'groups', { immersive: true }),
  },
  { path: paths.group(), element: <GroupsPage />, ...h('Group', 'groups') },
  {
    path: paths.groupInvite(),
    element: <InviteMembersPage />,
    ...h('Invite members', 'groups', { immersive: true }),
  },
  { path: paths.invitation(), element: <AcceptInvitationPage />, ...h('Invitation', 'groups') },
  {
    path: paths.completed,
    element: page(
      'Completed',
      'completed.png',
      'Review completed tasks, or restore them to their project.',
    ),
    ...h('Completed', 'completed'),
  },
  { path: paths.search, element: page('Search', 'search.png'), ...h('Search', 'search') },
  { path: paths.more, element: page('More', 'today.png · mobile More hub'), ...h('More', 'more') },
  {
    path: paths.settings,
    element: page(
      'Settings',
      'settings.png',
      'Edit your profile, choose your theme, and manage notifications.',
    ),
    ...h('Settings', 'settings'),
  },
  {
    path: paths.settingsProfile,
    element: page('Edit profile', 'settings.png · mobile'),
    ...h('Edit profile', 'settings'),
  },
  {
    path: paths.settingsNotifications,
    element: page('Notifications', 'settings.png · mobile'),
    ...h('Notifications', 'settings'),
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
          { path: paths.signUp, element: <SignUpPage />, ...h('Sign up') },
          { path: paths.logIn, element: <LoginPage />, ...h('Log in') },
        ],
      },
      {
        path: paths.welcome,
        element: authPage('How would you like to start?', 'sign_in.png'),
        ...h('Welcome'),
      },
      {
        path: paths.forgotPassword,
        element: authPage('Reset your password.', 'sign_in.png'),
        ...h('Reset password'),
      },
      {
        path: paths.forgotPasswordSent,
        element: authPage('Check your inbox.', 'sign_in.png'),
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
