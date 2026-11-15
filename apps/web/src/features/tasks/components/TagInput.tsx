import { useId, useState, type KeyboardEvent } from 'react';
import { TASK_LIMITS } from '@wysp/shared';
import { useT } from '@/shared/lib/i18n';
import { Icon } from '@/shared/ui';

/** Chips + free text: Enter, comma or blur adds a tag; Backspace on empty removes the last. Suggests existing tags. */
export function TagInput({
  value,
  onChange,
  suggestions = [],
  error,
}: {
  value: string[];
  onChange: (tags: string[]) => void;
  suggestions?: string[];
  error?: string;
}) {
  const { lang } = useT();
  const [text, setText] = useState('');
  const id = useId();
  const add = (raw: string) => {
    const t = raw.replace(/^#+/, '').trim();
    if (!t || t.length > TASK_LIMITS.tagMax || value.length >= TASK_LIMITS.tagsPerTask)
      return setText('');
    if (!value.some((v) => v.toLowerCase() === t.toLowerCase())) onChange([...value, t]);
    setText('');
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(text);
    } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
  };
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-meta text-ink-muted font-medium">
        {lang === 'fa' ? 'برچسب‌ها' : 'Tags'}
      </label>
      <div
        className={`bg-field rounded-control focus-within:border-focus focus-within:ring-focus min-h-(--w-control-h) flex flex-wrap items-center gap-2 border px-2.5 py-1.5 focus-within:ring-1 ${error ? 'border-danger' : 'border-line'}`}
      >
        {value.map((t) => (
          <span
            key={t}
            className="bg-nav-active text-nav-active-fg text-caption rounded-chip inline-flex items-center gap-1 px-2 py-1 font-medium"
            data-testid="tag-chip"
          >
            #{t}
            <button
              type="button"
              aria-label={lang === 'fa' ? `حذف برچسب ${t}` : `Remove tag ${t}`}
              className="hover:text-ink rounded-full"
              onClick={() => onChange(value.filter((v) => v !== t))}
            >
              <Icon name="close" size="sm" className="size-3.5" />
            </button>
          </span>
        ))}
        <input
          id={id}
          list={`${id}-list`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          onBlur={() => add(text)}
          placeholder={value.length ? '' : lang === 'fa' ? 'طراحی، وب‌سایت…' : 'Design, Website…'}
          className="text-body text-ink placeholder:text-ink-subtle min-w-24 flex-1 bg-transparent py-1 outline-none"
        />
        <datalist id={`${id}-list`}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      {error ? (
        <p className="text-caption text-danger flex items-center gap-1.5">
          <Icon name="error" size="sm" />
          {error}
        </p>
      ) : (
        <p className="text-caption text-ink-subtle">
          {lang === 'fa' ? 'برای افزودن برچسب، Enter را بزنید.' : 'Press Enter to add a tag.'}
        </p>
      )}
    </div>
  );
}
