import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { cn } from '@/shared/lib/cn';
import { useT } from '@/shared/lib/i18n';
import { Icon, type IconName } from './icons';
import { IconButton } from './IconButton';
import { Kbd } from './Kbd';

type Tone = 'success' | 'error' | 'info';
export interface ToastInput {
  title: string;
  description?: string;
  tone?: Tone;
  action?: { label: string; onClick: () => void };
  /** ms; 0 = stay until dismissed. Default 6000 (errors 9000). */
  duration?: number;
}
interface ToastItem extends ToastInput {
  id: number;
}

const ToastContext = createContext<{
  show: (t: ToastInput) => void;
  dismiss: (id: number) => void;
} | null>(null);
export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
};

const toneIcon: Record<Tone, IconName> = { success: 'success', error: 'error', info: 'info' };

/**
 * Toasts with an explicit Undo button (never keyboard-only) and ⌘/Ctrl+Z as a shortcut for the newest one.
 * Live region is polite, errors assertive. Sits above the bottom nav on mobile.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setItems((xs) => xs.filter((x) => x.id !== id));
  }, []);

  const show = useCallback(
    (t: ToastInput) => {
      const id = ++seq.current;
      setItems((xs) => [...xs.slice(-2), { ...t, id }]);
      const ms = t.duration ?? (t.tone === 'error' ? 9000 : 6000);
      if (ms > 0)
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), ms),
        );
    },
    [dismiss],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable))
        return;
      const latest = [...items].reverse().find((i) => i.action);
      if (latest?.action) {
        e.preventDefault();
        latest.action.onClick();
        dismiss(latest.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [items, dismiss]);

  const { t: translate } = useT();
  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-20 z-[60] flex flex-col gap-3 md:inset-x-auto md:bottom-6 md:left-[calc(var(--w-sidebar-w-collapsed)+1.5rem)] md:w-[26rem] lg:left-[calc(var(--w-sidebar-w)+2.75rem)] rtl:md:left-auto rtl:md:right-[calc(var(--w-sidebar-w-collapsed)+1.5rem)] rtl:lg:left-auto rtl:lg:right-[calc(var(--w-sidebar-w)+2.75rem)]">
        {items.map((t) => (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            data-testid="toast"
            className="bg-surface border-line shadow-toast rounded-card pointer-events-auto flex items-start gap-3 border p-4"
          >
            <Icon
              name={toneIcon[t.tone ?? 'success']}
              className={cn('mt-0.5 shrink-0', t.tone === 'error' ? 'text-danger' : 'text-accent')}
            />
            <div className="min-w-0 flex-1">
              <p className="text-body text-ink font-medium">{t.title}</p>
              {t.description ? (
                <p className="text-meta text-ink-muted mt-0.5">{t.description}</p>
              ) : null}
            </div>
            {t.action ? (
              <button
                type="button"
                className="text-body text-link hover:bg-surface-raised rounded-chip inline-flex h-8 shrink-0 items-center gap-2 px-2 font-semibold"
                onClick={() => {
                  t.action!.onClick();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
                <span className="hidden md:inline">
                  <Kbd>⌘Z</Kbd>
                </span>
              </button>
            ) : null}
            <IconButton
              icon="close"
              label={translate('close', 'Dismiss')}
              variant="ghost"
              tooltip={false}
              className="-my-1 -mr-1 size-8 rtl:-mr-0 rtl:-ml-1"
              onClick={() => dismiss(t.id)}
            />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
