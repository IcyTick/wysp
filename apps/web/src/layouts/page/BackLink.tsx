import { Link } from 'react-router';
import { Icon } from '@/shared/ui';

/** Mobile-only "‹ Today" link shown on immersive form pages (the header and bottom nav are hidden there). */
export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="text-meta text-link rounded-chip mb-4 inline-flex items-center gap-1 font-medium md:hidden"
    >
      <Icon name="back" size="sm" /> {label}
    </Link>
  );
}
