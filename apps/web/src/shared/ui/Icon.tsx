import { icons, iconSizes, ICON_STROKE, type IconName, type IconSize } from './icon-registry';

export const RTL_FLIP_ICONS = new Set<IconName>([
  'chevron-right',
  'chevron-left',
  'forward',
  'back',
  'panel',
  'panelOpen',
  'panelClose',
]);

export interface IconProps {
  name: IconName;
  size?: IconSize;
  className?: string;
  /** Provide a label only when the icon stands alone; otherwise it is decorative. */
  label?: string;
  /** Explicitly control horizontal flipping in RTL (defaults to true for directional icons). */
  flipRtl?: boolean;
}

export function Icon({ name, size = 'md', className, label, flipRtl }: IconProps) {
  const Cmp = icons[name];
  const px = iconSizes[size];
  const shouldFlip = flipRtl ?? RTL_FLIP_ICONS.has(name);

  return (
    <Cmp
      width={px}
      height={px}
      strokeWidth={ICON_STROKE}
      absoluteStrokeWidth={false}
      data-rtl-flip={shouldFlip ? 'true' : undefined}
      className={className}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
      focusable="false"
    />
  );
}
