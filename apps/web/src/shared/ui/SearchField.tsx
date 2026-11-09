import { useEffect, useState } from 'react';
import { Icon } from './icons';

/** Search box that updates its owner after a short pause (the owner usually writes the value to the URL). */
export function SearchField({
  value,
  onChange,
  label,
  testId = 'search-field',
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  testId?: string;
  className?: string;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text === value) return;
    const t = setTimeout(() => onChange(text.trim()), 250);
    return () => clearTimeout(t);
  }, [text, value, onChange]);
  return (
    <div className={`relative ${className ?? ''}`}>
      <Icon
        name="search"
        className="text-ink-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
      />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={label}
        aria-label={label}
        data-testid={testId}
        className="border-line bg-field text-body text-ink placeholder:text-ink-subtle focus:border-focus focus:ring-focus rounded-control h-(--w-control-h) w-full border pl-10 pr-3 outline-none focus:ring-1"
      />
    </div>
  );
}
