import { paths } from './router/paths';
import type { IconName } from '@/shared/ui/icons';

export interface NavItem {
  key: string;
  label: string;
  to: string;
  icon: IconName;
}

/** Desktop/tablet sidebar, in the order shown on every screen. */
export const sidebarNav: NavItem[] = [
  { key: 'inbox', label: 'Inbox', to: paths.inbox, icon: 'inbox' },
  { key: 'today', label: 'Today', to: paths.today, icon: 'today' },
  { key: 'upcoming', label: 'Upcoming', to: paths.upcoming, icon: 'upcoming' },
  { key: 'projects', label: 'Projects', to: paths.projects, icon: 'projects' },
  { key: 'groups', label: 'Groups', to: paths.groups, icon: 'groups' },
  { key: 'completed', label: 'Completed', to: paths.completed, icon: 'completed' },
  { key: 'search', label: 'Search', to: paths.search, icon: 'search' },
  { key: 'settings', label: 'Settings', to: paths.settings, icon: 'settings' },
];

const byKey = Object.fromEntries(sidebarNav.map((i) => [i.key, i]));

/** Mobile bottom navigation: Today · Inbox · Upcoming · More. */
export const mobileTabs: NavItem[] = [
  byKey.today!,
  byKey.inbox!,
  byKey.upcoming!,
  { key: 'more', label: 'More', to: paths.more, icon: 'projects' },
];

/** Destinations reached through the mobile "More" hub (so More stays highlighted inside them). */
export const moreItems: NavItem[] = ['projects', 'groups', 'completed', 'search', 'settings'].map(
  (k) => byKey[k]!,
);
