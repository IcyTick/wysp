import { PROJECT_COLOR, type ProjectColor } from '@wysp/shared';
import { cn } from '@/shared/lib/cn';
import { Icon } from '@/shared/ui';

import { swatchBg } from '../lib/colors';

const name: Record<ProjectColor, string> = {
  LAVENDER: 'Lavender',
  CYAN: 'Cyan',
  AMBER: 'Amber',
  MINT: 'Mint',
};

/** Four colour dots (radio group; the chosen one shows ✓ so colour is never the only cue). */
export function ColorSwatchPicker({
  value,
  onChange,
  label = 'Project color',
}: {
  value: ProjectColor;
  onChange: (c: ProjectColor) => void;
  label?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-meta text-ink-muted font-medium">{label}</legend>
      <div role="radiogroup" aria-label={label} className="flex gap-3">
        {PROJECT_COLOR.map((c) => (
          <label key={c} className="relative cursor-pointer">
            <input
              type="radio"
              name="project-color"
              value={c}
              checked={value === c}
              onChange={() => onChange(c)}
              className="peer sr-only"
            />
            <span
              title={name[c]}
              className={cn(
                'border-line peer-checked:ring-focus peer-focus-visible:outline-focus text-primary-fg flex size-10 items-center justify-center rounded-full border peer-checked:ring-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2',
                swatchBg[c],
              )}
            >
              {value === c ? <Icon name="check" size="sm" /> : null}
              <span className="sr-only">{name[c]}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="text-caption text-ink-subtle">
        {name[value]} marks this project in lists and on tasks.
      </p>
    </fieldset>
  );
}
