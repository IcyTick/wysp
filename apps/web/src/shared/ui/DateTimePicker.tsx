import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { cn } from '@/shared/lib/cn';
import {
  addDays,
  addMonths,
  formatDayNumber,
  formatMedium,
  formatMonth,
  localToday,
  monthGrid,
  monthOf,
  getWeekdayLabels,
} from '@/shared/lib/dates';
import { useT } from '@/shared/lib/i18n';
import { FieldShell, fieldControlClass, fieldStateClass } from './Field';
import { Icon, type IconName } from './icons';
import { IconButton } from './IconButton';

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const TIME_PRESETS = ['09:00', '12:00', '15:00', '17:00', '18:00'] as const;

function useDismiss(open: boolean, onClose: () => void, root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, root]);
}

function PickerTrigger({
  id,
  open,
  disabled,
  error,
  describedBy,
  icon,
  children,
  onClick,
  placeholder,
}: {
  id: string;
  open: boolean;
  disabled?: boolean;
  error?: string;
  describedBy?: string;
  icon: IconName;
  children: ReactNode;
  onClick: () => void;
  placeholder: boolean;
}) {
  return (
    <button
      id={id}
      type="button"
      disabled={disabled}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy}
      onClick={onClick}
      className={cn(
        fieldControlClass,
        fieldStateClass(error),
        'h-(--w-control-h) relative flex items-center gap-2 px-3.5 pr-10 text-left rtl:text-right rtl:pr-3.5 rtl:pl-10',
        placeholder && 'text-ink-subtle',
      )}
    >
      {children}
      <Icon
        name={icon}
        className="text-ink-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rtl:right-auto rtl:left-3"
      />
    </button>
  );
}

function Popover({
  id,
  labelledBy,
  className,
  children,
}: {
  id: string;
  labelledBy: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [placeTop, setPlaceTop] = useState(false);

  useEffect(() => {
    const updatePosition = () => {
      if (!ref.current) return;
      const popoverEl = ref.current;
      const parent = popoverEl.parentElement;
      const trigger =
        parent?.querySelector<HTMLElement>('button[aria-haspopup="dialog"]') ??
        parent?.querySelector<HTMLElement>('button') ??
        parent;
      const triggerRect = trigger?.getBoundingClientRect();
      const popoverRect = popoverEl.getBoundingClientRect();
      const popoverHeight = popoverRect.height || popoverEl.offsetHeight || 330;

      if (!triggerRect) return;

      // Available space strictly below and above the selector trigger:
      const spaceBelow = window.innerHeight - triggerRect.bottom;
      const spaceAbove = triggerRect.top;
      const margin = 12;

      // Display at bottom of selector if there is space available for it and it fits
      if (spaceBelow >= popoverHeight + margin) {
        setPlaceTop(false);
      } else if (spaceAbove >= popoverHeight + margin) {
        setPlaceTop(true);
      } else {
        setPlaceTop(spaceAbove > spaceBelow);
      }
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, []);

  return (
    <div
      ref={ref}
      id={id}
      role="dialog"
      aria-labelledby={labelledBy}
      className={cn(
        'bg-surface shadow-popover rounded-card border-line absolute z-50 w-full min-w-72 border p-3',
        placeTop ? 'bottom-full mb-2' : 'top-full mt-2',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function DateField({
  label,
  value,
  onChange,
  error,
  helper,
  required,
  id,
  name,
}: {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  error?: string;
  helper?: ReactNode;
  required?: boolean;
  id?: string;
  name?: string;
}) {
  const auto = useId();
  const fid = id ?? auto;
  const panelId = `${fid}-panel`;
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const today = localToday();
  const [view, setView] = useState(() => monthOf(value || today));
  const weeks = useMemo(() => monthGrid(view), [view]);
  const { t, language } = useT();
  const weekdays = useMemo(() => getWeekdayLabels(language), [language]);

  useEffect(() => {
    if (open) setView(monthOf(value || localToday()));
  }, [open, value]);

  useDismiss(open, () => setOpen(false), root);

  const pick = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  const onDayKey = (e: KeyboardEvent<HTMLButtonElement>, iso: string) => {
    const delta =
      e.key === 'ArrowLeft'
        ? -1
        : e.key === 'ArrowRight'
          ? 1
          : e.key === 'ArrowUp'
            ? -7
            : e.key === 'ArrowDown'
              ? 7
              : 0;
    if (!delta) return;
    e.preventDefault();
    const next = addDays(iso, delta);
    setView(monthOf(next));
    queueMicrotask(() =>
      root.current?.querySelector<HTMLButtonElement>(`[data-iso="${next}"]`)?.focus(),
    );
  };

  return (
    <FieldShell id={fid} label={label} required={required} helper={helper} error={error}>
      <div ref={root} className="relative">
        <PickerTrigger
          id={fid}
          open={open}
          error={error}
          describedBy={error || helper ? `${fid}-msg` : undefined}
          icon="calendar"
          placeholder={!value}
          onClick={() => setOpen((o) => !o)}
        >
          {value ? formatMedium(value, language) : t('selectDate', 'Select a date')}
        </PickerTrigger>
        <input
          type="date"
          name={name}
          tabIndex={-1}
          aria-hidden="true"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="sr-only"
        />
        {open ? (
          <Popover id={panelId} labelledBy={fid}>
            <div className="mb-3 flex items-center gap-1">
              <IconButton
                icon="back"
                label={t('previousMonth', 'Previous month')}
                variant="ghost"
                tooltip={false}
                onClick={() => setView((m) => addMonths(m, -1))}
                className="size-9"
              />
              <p className="text-body text-ink flex-1 text-center font-medium">
                {formatMonth(view, language)}
              </p>
              <IconButton
                icon="forward"
                label={t('nextMonth', 'Next month')}
                variant="ghost"
                tooltip={false}
                onClick={() => setView((m) => addMonths(m, 1))}
                className="size-9"
              />
            </div>
            <div className="mb-1 grid grid-cols-7">
              {weekdays.map((w) => (
                <span key={w} className="text-caption text-ink-muted py-1 text-center font-medium">
                  {w.slice(0, 2)}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5">
              {weeks.flat().map((iso) => {
                const inMonth = iso.startsWith(view);
                const isToday = iso === today;
                const isSel = iso === value;
                return (
                  <button
                    key={iso}
                    type="button"
                    data-iso={iso}
                    onClick={() => pick(iso)}
                    onKeyDown={(e) => onDayKey(e, iso)}
                    aria-pressed={isSel}
                    aria-label={iso}
                    className={cn(
                      'text-body flex size-9 items-center justify-center rounded-full font-medium transition-colors',
                      inMonth
                        ? 'text-ink hover:bg-surface-raised'
                        : 'text-ink-subtle hover:bg-surface-raised',
                      isToday && !isSel && 'bg-primary/25 text-ink',
                      isSel && 'bg-primary text-primary-fg hover:bg-primary/85',
                    )}
                  >
                    {formatDayNumber(iso, language)}
                  </button>
                );
              })}
            </div>
            <div className="border-line mt-3 flex flex-wrap gap-1.5 border-t pt-3">
              <QuickChip onClick={() => pick(today)}>{t('today', 'Today')}</QuickChip>
              <QuickChip onClick={() => pick(addDays(today, 1))}>{t('tomorrow', 'Tomorrow')}</QuickChip>
              {value ? (
                <QuickChip
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                >
                  {t('clear', 'Clear')}
                </QuickChip>
              ) : null}
            </div>
          </Popover>
        ) : null}
      </div>
    </FieldShell>
  );
}

function QuickChip({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-caption text-ink-muted hover:bg-surface-raised hover:text-ink rounded-chip h-8 px-2.5 font-medium transition-colors"
    >
      {children}
    </button>
  );
}

function parseClock(value: string): [string, string] {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return m ? [m[1]!, m[2]!] : ['', ''];
}

export function TimeField({
  label,
  value,
  onChange,
  error,
  helper,
  required,
  disabled,
  id,
  name,
}: {
  label: string;
  value: string;
  onChange: (hhmm: string) => void;
  error?: string;
  helper?: ReactNode;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  name?: string;
}) {
  const auto = useId();
  const fid = id ?? auto;
  const panelId = `${fid}-panel`;
  const root = useRef<HTMLDivElement>(null);
  const hourRef = useRef<HTMLDivElement>(null);
  const minuteRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [hour, minute] = parseClock(value);
  const { t } = useT();

  useDismiss(open, () => setOpen(false), root);

  useEffect(() => {
    if (!open) return;
    const scrollTo = (el: HTMLDivElement | null, sel: string) => {
      const item = el?.querySelector<HTMLElement>(sel);
      if (!el || !item) return;
      el.scrollTop = item.offsetTop - el.clientHeight / 2 + item.clientHeight / 2;
    };
    queueMicrotask(() => {
      if (hour) scrollTo(hourRef.current, `[data-hour="${hour}"]`);
      if (minute) scrollTo(minuteRef.current, `[data-minute="${minute}"]`);
    });
  }, [open, hour, minute]);

  const setPart = (h: string, m: string) => {
    if (h && m) onChange(`${h}:${m}`);
  };

  return (
    <FieldShell id={fid} label={label} required={required} helper={helper} error={error}>
      <div ref={root} className="relative">
        <PickerTrigger
          id={fid}
          open={open}
          disabled={disabled}
          error={error}
          describedBy={error || helper ? `${fid}-msg` : undefined}
          icon="clock"
          placeholder={!value}
          onClick={() => setOpen((o) => !o)}
        >
          {value || t('selectTime', 'Select a time')}
        </PickerTrigger>
        <input
          type="time"
          name={name}
          tabIndex={-1}
          aria-hidden="true"
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="sr-only"
        />
        {open && !disabled ? (
          <Popover id={panelId} labelledBy={fid}>
            <div className="grid grid-cols-2 gap-2">
              <TimeColumn
                refEl={hourRef}
                label={t('hours', 'Hours')}
                items={HOURS}
                selected={hour}
                dataKey="hour"
                onSelect={(h) => setPart(h, minute || '00')}
              />
              <TimeColumn
                refEl={minuteRef}
                label={t('minutes', 'Minutes')}
                items={MINUTES}
                selected={minute}
                dataKey="minute"
                onSelect={(m) => setPart(hour || '09', m)}
              />
            </div>
            <div className="border-line mt-3 flex flex-wrap gap-1.5 border-t pt-3">
              {TIME_PRESETS.map((t) => (
                <QuickChip
                  key={t}
                  onClick={() => {
                    onChange(t);
                    setOpen(false);
                  }}
                >
                  {t}
                </QuickChip>
              ))}
              {value ? (
                <QuickChip
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                >
                  {t('clear', 'Clear')}
                </QuickChip>
              ) : null}
            </div>
          </Popover>
        ) : null}
      </div>
    </FieldShell>
  );
}

function TimeColumn({
  refEl,
  label,
  items,
  selected,
  dataKey,
  onSelect,
}: {
  refEl: RefObject<HTMLDivElement | null>;
  label: string;
  items: string[];
  selected: string;
  dataKey: 'hour' | 'minute';
  onSelect: (v: string) => void;
}) {
  return (
    <div>
      <p className="text-caption text-ink-muted mb-1.5 font-medium">{label}</p>
      <div ref={refEl} className="border-line rounded-control h-44 overflow-y-auto border p-1">
        {items.map((item) => {
          const isSel = item === selected;
          return (
            <button
              key={item}
              type="button"
              {...{ [`data-${dataKey}`]: item }}
              onClick={() => onSelect(item)}
              className={cn(
                'text-body rounded-chip flex h-8 w-full items-center justify-center font-medium transition-colors',
                isSel ? 'bg-nav-active text-nav-active-fg' : 'text-ink hover:bg-surface-raised',
              )}
            >
              {item}
              {isSel ? (
                <Icon name="check" size="sm" className="ml-1.5 size-3.5 rtl:ml-0 rtl:mr-1.5" />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
