import { paths } from './router/paths';
import type { IconName } from '@/shared/ui/icons';

export interface NavItem {
  key: string;
  label: string;
  to: string;
  icon: IconName;
}

/** Desktop/tablet sidebar for v0.2: Today, Upcoming, Completed, Settings. */
export const sidebarNav: NavItem[] = [
  { key: 'today', label: 'Today', to: paths.today, icon: 'today' },
  { key: 'upcoming', label: 'Upcoming', to: paths.upcoming, icon: 'upcoming' },
  { key: 'completed', label: 'Completed', to: paths.completed, icon: 'completed' },
  { key: 'settings', label: 'Settings', to: paths.settings, icon: 'settings' },
];

/** Mobile bottom navigation for v0.2: Today · Upcoming · Completed · Settings. */
export const mobileTabs: NavItem[] = sidebarNav;

/** No extra hub pages in v0.2. */
export const moreItems: NavItem[] = [];
