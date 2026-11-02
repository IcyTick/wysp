import { icons, iconSizes, ICON_STROKE, type IconName, type IconSize } from './icon-registry';

export interface IconProps {
  name: IconName;
  size?: IconSize;
  className?: string;
  /** Provide a label only when the icon stands alone; otherwise it is decorative. */
  label?: string;
}

export function Icon({ name, size = 'md', className, label }: IconProps) {
  const Cmp = icons[name];
  const px = iconSizes[size];
  return (
    <Cmp
      width={px}
      height={px}
      strokeWidth={ICON_STROKE}
      absoluteStrokeWidth={false}
      className={className}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
      focusable="false"
    />
  );
}
