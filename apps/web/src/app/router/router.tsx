import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { AppShellLayout } from '@/layouts/AppShellLayout';
import { RequireAuth } from '@/features/auth/components/RequireAuth';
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
    path: paths.completed,
    lazy: () =>
      import('@/features/completed/pages/CompletedPage').then((m) => ({
        Component: m.CompletedPage,
      })),
    ...h('Completed', 'completed'),
  },
  {
    path: paths.settings,
    lazy: () =>
      import('@/features/settings/pages/SettingsPage').then((m) => ({
        Component: m.SettingsPage,
      })),
    ...h('Settings', 'settings'),
  },
  { path: '*', element: <Navigate to={paths.today} replace /> },
];

export const router = createBrowserRouter([
  {
    element: <RequireAuth />,
    children: [{ element: <AppShellLayout />, children: workspaceRoutes }],
  },
]);
