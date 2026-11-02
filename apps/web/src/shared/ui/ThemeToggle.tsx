import { THEME_PREFERENCE, type ThemePreference } from '@wysp/shared';
import { useUiStore } from '@/stores/ui.store';
import { SegmentedControl } from './SegmentedControl';

const labels: Record<ThemePreference, string> = { light: 'Light', dark: 'Dark', system: 'System' };

export function ThemeToggle({ className }: { className?: string }) {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  return (
    <SegmentedControl
      label="Theme"
      className={className}
      value={theme}
      onChange={setTheme}
      options={THEME_PREFERENCE.map((value) => ({ value, label: labels[value], icon: value }))}
    />
  );
}
