import { PROJECT_COLOR, type ProjectColor } from '@wysp/shared';
import { cn } from '@/shared/lib/cn';
import { Icon } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';
import { PROJECT_COLOR_MAP, findClosestProjectColor, swatchBg } from '../lib/colors';

/**
 * Project colour picker: displays curated color options as swatches with checkmarks
 * plus an interactive color picker to choose across the color spectrum.
 */
export function ColorSwatchPicker({
  value,
  onChange,
  label,
}: {
  value: ProjectColor;
  onChange: (c: ProjectColor) => void;
  label?: string;
}) {
  const { lang } = useT();
  const displayLabel = label ?? (lang === 'fa' ? 'رنگ پروژه' : 'Project color');
  const currentMeta = PROJECT_COLOR_MAP[value] ?? PROJECT_COLOR_MAP.LAVENDER;

  return (
    <fieldset className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <legend className="text-meta text-ink-muted font-medium">{displayLabel}</legend>
        <span className="text-caption text-ink-subtle font-mono text-[11px]">
          {currentMeta.label} ({currentMeta.hex})
        </span>
      </div>

      <div role="radiogroup" aria-label={displayLabel} className="flex flex-wrap items-center gap-2.5">
        {PROJECT_COLOR.map((c) => {
          const meta = PROJECT_COLOR_MAP[c];
          const isSelected = value === c;
          return (
            <label key={c} className="relative cursor-pointer">
              <input
                type="radio"
                name="project-color"
                value={c}
                checked={isSelected}
                onChange={() => onChange(c)}
                className="peer sr-only"
              />
              <span
                title={`${meta.label} (${meta.hex})`}
                className={cn(
                  'border-line peer-checked:ring-focus peer-focus-visible:outline-focus text-primary-fg flex size-9 items-center justify-center rounded-full border transition-transform hover:scale-105 peer-checked:ring-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2',
                  swatchBg[c],
                )}
              >
                {isSelected ? (
                  <Icon name="check" size="sm" className="size-4 stroke-[2.5]" />
                ) : null}
                <span className="sr-only">{meta.label}</span>
              </span>
            </label>
          );
        })}

        {/* Interactive rainbow color picker tool */}
        <label
          className="border-line shadow-xs group relative flex size-9 cursor-pointer items-center justify-center rounded-full border transition-transform hover:scale-105"
          style={{
            background:
              'conic-gradient(from 0deg, #f43f5e, #f97316, #eab308, #10b981, #06b6d4, #6366f1, #a855f7, #f43f5e)',
          }}
          title="Pick from color picker"
        >
          <input
            type="color"
            value={currentMeta.hex}
            onChange={(e) => {
              const closest = findClosestProjectColor(e.target.value);
              onChange(closest);
            }}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            aria-label="Pick a custom color with color picker"
          />
          <span className="bg-surface/90 shadow-xs pointer-events-none flex size-3.5 items-center justify-center rounded-full">
            <span className="bg-ink size-1.5 rounded-full" />
          </span>
        </label>
      </div>

      <p className="text-caption text-ink-subtle">
        {lang === 'fa'
          ? `رنگ انتخابی، این پروژه را در لیست‌ها، تقویم و وظایف متمایز می‌کند.`
          : `${currentMeta.label} marks this project in lists, calendar chips, and on tasks.`}
      </p>
    </fieldset>
  );
}
