import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { AppShellLayout } from '@/layouts/AppShellLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { RedirectIfAuthed, RequireAuth } from '@/features/auth/components/RequireAuth';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { ForgotPasswordSentPage } from '@/features/auth/pages/ForgotPasswordSentPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { SignUpPage } from '@/features/auth/pages/SignUpPage';
import { CompletedPage } from '@/features/completed/pages/CompletedPage';
import { AcceptInvitationPage } from '@/features/groups/pages/AcceptInvitationPage';
import { CreateGroupPage } from '@/features/groups/pages/CreateGroupPage';
import { GroupsPage } from '@/features/groups/pages/GroupsPage';
import { InviteMembersPage } from '@/features/groups/pages/InviteMembersPage';
import { MorePage } from '@/features/more/pages/MorePage';
import { WelcomePage } from '@/features/onboarding/pages/WelcomePage';
import { ProjectDetailPage } from '@/features/projects/pages/ProjectDetailPage';
import { AddProjectPage, EditProjectPage } from '@/features/projects/pages/ProjectFormPages';
import { ProjectsPage } from '@/features/projects/pages/ProjectsPage';
import { SearchPage } from '@/features/search/pages/SearchPage';
import { EditProfilePage } from '@/features/settings/pages/EditProfilePage';
import { NotificationsPage } from '@/features/settings/pages/NotificationsPage';
import { SettingsPage } from '@/features/settings/pages/SettingsPage';
import { InboxPage } from '@/features/tasks/pages/InboxPage';
import { AddTaskPage, EditTaskPage } from '@/features/tasks/pages/TaskFormPages';
import { TodayPage } from '@/features/tasks/pages/TodayPage';
import { UpcomingPage } from '@/features/tasks/pages/UpcomingPage';
import type { RouteHandle } from './handle';
import { paths } from './paths';

const h = (
  title: string,
  nav?: string,
  extra: Partial<RouteHandle> = {},
): { handle: RouteHandle } => ({ handle: { title, nav, ...extra } });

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
    element: <CompletedPage />,
    ...h('Completed', 'completed'),
  },
  { path: paths.search, element: <SearchPage />, ...h('Search', 'search') },
  { path: paths.more, element: <MorePage />, ...h('More', 'more') },
  {
    path: paths.settings,
    element: <SettingsPage />,
    ...h('Settings', 'settings'),
  },
  {
    path: paths.settingsProfile,
    element: <EditProfilePage />,
    ...h('Edit profile', 'settings', { immersive: true }),
  },
  {
    path: paths.settingsNotifications,
    element: <NotificationsPage />,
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
          { path: paths.signUp, element: <SignUpPage />, ...h('Sign up') },
          { path: paths.logIn, element: <LoginPage />, ...h('Log in') },
        ],
      },
      {
        path: paths.welcome,
        element: <WelcomePage />,
        ...h('Welcome'),
      },
      {
        path: paths.forgotPassword,
        element: <ForgotPasswordPage />,
        ...h('Reset password'),
      },
      {
        path: paths.forgotPasswordSent,
        element: <ForgotPasswordSentPage />,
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
