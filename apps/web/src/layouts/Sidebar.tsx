import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';
import { cn } from '@/shared/lib/cn';
import { Avatar, DropdownMenu, Logo, LogoMark } from '@/shared/ui';
import { useLogout, useUser } from '@/features/auth/api/session';
import { isGuestMode } from '@/features/auth/lib/guest-storage';
import { Icon } from '@/shared/ui/icons';
import { sidebarNav } from '@/app/navigation';
import { useRouteHandle } from '@/app/router/handle';
import { useUiStore } from '@/stores/ui.store';
import { paths } from '@/app/router/paths';
import { useT, type TranslationKey } from '@/shared/lib/i18n';

/**
 * Animated, interactive workspace sidebar with smooth opening and closing actions:
 * - Open (expanded): 240px width with full brand wordmark, quick task button, labels, and shortcuts.
 * - Closed (collapsed): 76px compact icon rail with centered actions and tooltips.
 * - Closing & opening triggers: Header toggle action button + Ctrl+B / Cmd+B and '[' shortcuts.
 */
export function Sidebar() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);

  const handle = useRouteHandle();
  const user = useUser();
  const logout = useLogout();
  const nav = useNavigate();
  const location = useLocation();
  const { t, lang } = useT();

  const currentFrom = encodeURIComponent(location.pathname + location.search);

  // Periodic nudge to show the sidebar opener icon on the collapsed logo mark
  const [peekOpener, setPeekOpener] = useState(false);

  useEffect(() => {
    if (!collapsed) {
      setPeekOpener(false);
      return;
    }

    let hideTimer: ReturnType<typeof setTimeout> | null = null;

    const triggerPeek = () => {
      setPeekOpener(true);
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        setPeekOpener(false);
      }, 1800);
    };

    const initialTimer = setTimeout(triggerPeek, 1200);
    const intervalTimer = setInterval(triggerPeek, 8000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(intervalTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [collapsed]);

  // Keyboard shortcuts:
  // - 'N' to open Add Task (when not editing an input)
  // - 'Ctrl+B' / 'Cmd+B' or '[' to toggle sidebar open/closed
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target?.closest(
        'input, textarea, [contenteditable="true"], [role="textbox"], dialog',
      );

      // Toggle sidebar shortcut: Ctrl+B / Cmd+B or '[' (outside inputs)
      if (
        (e.key.toLowerCase() === 'b' && (e.ctrlKey || e.metaKey)) ||
        (e.key === '[' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && !isInput)
      ) {
        e.preventDefault();
        toggleSidebar();
        return;
      }

      // New task shortcut: N (outside inputs)
      if (
        e.key.toLowerCase() === 'n' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.shiftKey &&
        !isInput
      ) {
        e.preventDefault();
        nav(`${paths.taskNew}?from=${currentFrom}`);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nav, currentFrom, toggleSidebar]);

  // Track if an "add" button is currently visible in the main page content
  const [hasVisiblePageAddButton, setHasVisiblePageAddButton] = useState(false);

  useEffect(() => {
    let animId: number | null = null;
    let throttleTimer: ReturnType<typeof setTimeout> | null = null;
    let lastRun = 0;
    const THROTTLE_MS = 100;

    const checkVisibility = () => {
      const main = document.getElementById('main') || document.querySelector('main');
      if (!main) {
        setHasVisiblePageAddButton(false);
        return;
      }

      // Query candidate add buttons inside main content
      const elements = main.querySelectorAll<HTMLElement>(
        'button, a, [data-add-button], [data-testid*="add"], [data-testid="capture-submit"]',
      );

      let found = false;
      const vh = window.innerHeight;
      const vw = window.innerWidth;

      for (let i = 0; i < elements.length; i++) {
        const el = elements[i];
        if (!el || !el.isConnected) continue;

        // Check if element is an Add button
        const isAdd =
          el.hasAttribute('data-add-button') ||
          (el.dataset.testid &&
            (el.dataset.testid.includes('add') || el.dataset.testid === 'capture-submit')) ||
          /^(add|new|create)\b/i.test(el.getAttribute('aria-label') || '') ||
          /^(add|new|create)\b/i.test(el.getAttribute('title') || '') ||
          /^(add|new|create)\s+/i.test((el.textContent || '').trim());

        if (!isAdd) continue;

        // Fast path: if hidden via offsetParent and not fixed, skip layout queries
        if (el.offsetParent === null && el.style.position !== 'fixed') continue;

        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const inViewport = rect.bottom > 0 && rect.top < vh && rect.right > 0 && rect.left < vw;
          if (inViewport) {
            // Check computed visibility only when geometry matches
            const style = window.getComputedStyle(el);
            if (
              style.display !== 'none' &&
              style.visibility !== 'hidden' &&
              style.opacity !== '0'
            ) {
              found = true;
              break;
            }
          }
        }
      }

      setHasVisiblePageAddButton(found);
    };

    const scheduleCheck = () => {
      const now = performance.now();
      if (now - lastRun >= THROTTLE_MS) {
        lastRun = now;
        if (animId !== null) cancelAnimationFrame(animId);
        animId = requestAnimationFrame(checkVisibility);
      } else if (!throttleTimer) {
        throttleTimer = setTimeout(
          () => {
            throttleTimer = null;
            lastRun = performance.now();
            if (animId !== null) cancelAnimationFrame(animId);
            animId = requestAnimationFrame(checkVisibility);
          },
          THROTTLE_MS - (now - lastRun),
        );
      }
    };

    // Initial check and short delays for route changes / dynamic content renders
    scheduleCheck();
    const t1 = setTimeout(scheduleCheck, 50);
    const t2 = setTimeout(scheduleCheck, 150);
    const t3 = setTimeout(scheduleCheck, 400);

    // Listen to scroll and resize
    window.addEventListener('scroll', scheduleCheck, { passive: true });
    window.addEventListener('resize', scheduleCheck, { passive: true });

    // Listen to DOM mutations in #main or document.body
    const targetNode = document.getElementById('main') || document.body;
    const observer = new MutationObserver(scheduleCheck);
    if (targetNode) {
      observer.observe(targetNode, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['style', 'class', 'hidden'],
      });
    }

    return () => {
      if (animId !== null) cancelAnimationFrame(animId);
      if (throttleTimer) clearTimeout(throttleTimer);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      window.removeEventListener('scroll', scheduleCheck);
      window.removeEventListener('resize', scheduleCheck);
      observer.disconnect();
    };
  }, [location.pathname, location.search]);

  return (
    <aside
      aria-label="Primary"
      className={cn(
        'bg-sidebar border-line sticky top-0 hidden h-dvh shrink-0 flex-col overflow-visible z-30 border-r transition-[width] duration-300 ease-in-out md:flex rtl:border-l rtl:border-r-0',
        collapsed ? 'w-(--w-sidebar-w-collapsed)' : 'w-(--w-sidebar-w)',
      )}
    >
      {/* Brand logo header:
          - When open: Brand logo (home link) on left, closing toggle button on right.
          - When closed: The logo acts as the sidebar opener. On hover it turns into the toggle sidebar icon.
      */}
      <div
        className={cn(
          'flex h-20 items-center transition-all duration-300 ease-in-out',
          collapsed ? 'justify-center px-2' : 'justify-between px-5',
        )}
      >
        {collapsed ? (
          <button
            type="button"
            onClick={toggleSidebar}
            title={`${t('openSidebar', 'Open sidebar')} (Ctrl+B)`}
            aria-label={t('openSidebar', 'Open sidebar')}
            className={cn(
              'group/logo-toggle focus-visible:outline-primary relative flex size-11 items-center justify-center rounded-xl transition-all duration-200 focus-visible:outline-2 active:scale-95',
              peekOpener ? 'bg-primary/10 text-primary' : 'hover:bg-surface-raised',
            )}
          >
            {/* Default state: Logo mark */}
            <div
              className={cn(
                'transition-all duration-300 ease-out',
                peekOpener
                  ? 'rotate-[-12deg] scale-75 opacity-0'
                  : 'group-hover/logo-toggle:rotate-[-12deg] group-hover/logo-toggle:scale-75 group-hover/logo-toggle:opacity-0',
              )}
            >
              <LogoMark size={30} />
            </div>

            {/* Opener icon: shown on hover or periodic peek */}
            <div
              className={cn(
                'text-primary absolute inset-0 flex items-center justify-center transition-all duration-300 ease-out',
                peekOpener
                  ? 'rotate-0 scale-100 opacity-100'
                  : 'rotate-12 scale-75 opacity-0 group-hover/logo-toggle:rotate-0 group-hover/logo-toggle:scale-100 group-hover/logo-toggle:opacity-100',
              )}
            >
              <Icon name="panelOpen" size="md" />
            </div>
          </button>
        ) : (
          <>
            <NavLink
              to={paths.today}
              aria-label="WYSP home"
              className="group/logo rounded-control flex items-center gap-2.5 transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97]"
            >
              <div className="relative flex items-center">
                <Logo markSize={30} wordmarkClassName="inline transition-opacity duration-200" />
              </div>
            </NavLink>

            <button
              type="button"
              onClick={toggleSidebar}
              title={`${t('closeSidebar', 'Close sidebar')} (Ctrl+B)`}
              aria-label={t('closeSidebar', 'Close sidebar')}
              className="group/toggle text-ink-muted hover:text-ink hover:bg-surface-raised flex size-8 items-center justify-center rounded-lg transition-all duration-200 hover:scale-105 active:scale-95"
            >
              <Icon
                name="panelClose"
                size="md"
                className="transition-transform duration-300 ease-out group-hover/toggle:-translate-x-0.5 rtl:group-hover/toggle:translate-x-0.5"
              />
            </button>
          </>
        )}
      </div>

      {/* Quick Action: New Task Button
          - Removed/hidden when an add button is visible in the current page.
          - Only shown when no add button is visible in the page.
      */}
      <div
        className={cn(
          'overflow-hidden transition-all duration-300 ease-in-out',
          hasVisiblePageAddButton
            ? 'pointer-events-none -my-0.5 max-h-0 pb-0 opacity-0'
            : 'max-h-16 pb-2 opacity-100',
          collapsed ? 'px-2' : 'px-3',
        )}
        aria-hidden={hasVisiblePageAddButton}
      >
        <button
          type="button"
          tabIndex={hasVisiblePageAddButton ? -1 : undefined}
          onClick={() => nav(`${paths.taskNew}?from=${currentFrom}`)}
          title={`${t('newTask', 'New task')} (N)`}
          aria-label={t('newTask', 'New task')}
          className={cn(
            'group/new-task flex items-center justify-center gap-2 rounded-xl transition-all duration-200',
            'bg-primary/12 text-primary hover:bg-primary hover:text-primary-fg hover:shadow-primary/20 hover:shadow-md active:scale-[0.97]',
            'border-primary/25 border border-dashed font-semibold',
            collapsed ? 'mx-auto size-10' : 'h-10 w-full justify-start px-3.5 text-sm',
          )}
        >
          <Icon
            name="add"
            size={collapsed ? 'md' : 'sm'}
            className="transition-transform duration-300 ease-out group-hover/new-task:rotate-90 group-hover/new-task:scale-110"
          />
          {!collapsed && (
            <>
              <span className="truncate">{t('newTask', 'New task')}</span>
              <kbd
                aria-hidden="true"
                className="bg-primary/20 text-primary group-hover/new-task:bg-primary-fg/20 group-hover/new-task:text-primary-fg ml-auto rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors rtl:ml-0 rtl:mr-auto"
              >
                N
              </kbd>
            </>
          )}
        </button>
      </div>

      {/* Main navigation list with active indicator bar, hover transforms, and icon spring */}
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-1.5 py-2">
        <ul className="flex flex-col gap-1">
          {sidebarNav.map((item) => {
            const active = handle?.nav === item.key;
            const isGuestGroups = item.key === 'groups' && isGuestMode();
            const label = t(item.key as TranslationKey, item.label);
            const titleText = isGuestGroups
              ? `${label} (${t('guestMode', 'Guest mode')})`
              : label;
            return (
              <li key={item.key}>
                <NavLink
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  title={collapsed ? titleText : undefined}
                  className={cn(
                    'group/item relative flex items-center rounded-xl transition-all duration-200',
                    collapsed
                      ? 'flex-col justify-center items-center gap-1 px-0.5 py-1.5 min-h-[52px] text-center'
                      : 'h-[40px] flex-row gap-3 px-3.5 text-sm',
                    active
                      ? 'bg-nav-active text-nav-active-fg shadow-xs font-semibold ring-1 ring-white/10'
                      : 'text-ink-muted hover:bg-surface-raised/80 hover:text-ink',
                    !collapsed &&
                      !active &&
                      'hover:translate-x-1 active:translate-x-0.5 rtl:hover:-translate-x-1 rtl:active:-translate-x-0.5',
                  )}
                >
                  {/* Left accent indicator bar (when open) */}
                  {active && !collapsed && (
                    <span
                      className="bg-primary shadow-primary/50 absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full shadow-sm transition-all duration-300 rtl:left-auto rtl:right-0 rtl:rounded-l-full rtl:rounded-r-none"
                      aria-hidden="true"
                    />
                  )}

                  {/* Icon with interactive hover spring / scale / rotate */}
                  <span
                    className={cn(
                      'flex items-center justify-center transition-all duration-200',
                      active
                        ? 'text-nav-active-fg scale-105'
                        : 'text-ink-muted group-hover/item:text-primary group-hover/item:scale-115 group-hover/item:rotate-6',
                    )}
                  >
                    <Icon name={item.icon} size="md" />
                  </span>

                  {/* Label */}
                  <span
                    className={cn(
                      'transition-colors duration-150',
                      collapsed
                        ? cn(
                            'text-center text-[10px] font-medium leading-[1.15]',
                            lang === 'en'
                              ? 'whitespace-nowrap tracking-tight'
                              : 'w-full break-normal whitespace-normal',
                          )
                        : 'truncate',
                    )}
                  >
                    {label}
                  </span>

                  {/* Guest limitation lock badge on Groups item */}
                  {isGuestGroups && !collapsed ? (
                    <span
                      className="bg-amber-500/15 text-amber-500 text-[10px] font-medium leading-none px-1.5 py-0.5 rounded-full ml-auto rtl:ml-0 rtl:mr-auto flex items-center gap-0.5"
                      title={t('guestMode', 'Guest mode')}
                    >
                      <Icon name="lock" size="xs" />
                    </span>
                  ) : !collapsed ? (
                    <span
                      className={cn(
                        'ml-auto size-1.5 rounded-full transition-all duration-200 rtl:ml-0 rtl:mr-auto',
                        active
                          ? 'bg-primary'
                          : 'bg-primary/40 opacity-0 group-hover/item:opacity-100',
                      )}
                      aria-hidden="true"
                    />
                  ) : null}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* User profile footer card with avatar hover scale, status dot, and account menu */}
      <div
        className={cn(
          'border-line border-t transition-all duration-200',
          collapsed ? 'p-2' : 'p-3',
        )}
      >
        <DropdownMenu
          side="top"
          align="start"
          className="w-full"
          trigger={
            <button
              type="button"
              aria-label={`Account menu for ${user.name}`}
              title={collapsed ? user.name : undefined}
              data-testid="account-menu"
              className={cn(
                'group/user rounded-xl transition-all duration-200',
                'hover:bg-surface-raised hover:shadow-xs active:scale-[0.98]',
                collapsed
                  ? 'mx-auto flex size-10 items-center justify-center p-0'
                  : 'flex w-full items-center justify-start gap-3 p-2 text-left rtl:text-right',
              )}
            >
              <div className="relative shrink-0">
                <Avatar
                  name={user.name}
                  className="transition-transform duration-200 group-hover/user:scale-105"
                />
                {/* Active workspace status indicator dot */}
                <span
                  className={cn(
                    'border-sidebar shadow-xs absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 rtl:-right-auto rtl:-left-0.5',
                    isGuestMode() ? 'bg-amber-500' : 'bg-emerald-500',
                  )}
                />
              </div>

              {!collapsed && (
                <>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="flex items-center gap-1.5">
                      <span className="text-body text-ink group-hover/user:text-primary block truncate font-medium transition-colors">
                        {user.name}
                      </span>
                      {isGuestMode() && (
                        <span className="bg-amber-500/15 text-amber-500 shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium leading-none">
                          {t('guestMode', 'Guest mode')}
                        </span>
                      )}
                    </div>
                    <span className="text-caption text-ink-muted block truncate">
                      {t('personalWorkspace', 'Personal workspace')}
                    </span>
                  </div>

                  <Icon
                    name="chevron-right"
                    size="sm"
                    className="text-ink-subtle group-hover/user:text-ink transition-transform duration-200 group-hover/user:translate-x-0.5 rtl:group-hover/user:-translate-x-0.5"
                  />
                </>
              )}
            </button>
          }
          items={
            isGuestMode()
              ? [
                  {
                    key: 'signup',
                    label: t('signUp', 'Create account'),
                    icon: 'sparkles',
                    onSelect: () => nav(paths.signUp),
                  },
                  {
                    key: 'login',
                    label: t('signIn', 'Log in'),
                    icon: 'groups',
                    onSelect: () => nav(paths.logIn),
                  },
                  {
                    key: 'profile',
                    label: t('profileAndAccount', 'Profile & Account'),
                    icon: 'pen',
                    onSelect: () => nav(paths.settingsProfile),
                  },
                  {
                    key: 'logout',
                    label: t('exitGuestMode', 'Exit guest mode'),
                    icon: 'logout',
                    destructive: true,
                    divider: true,
                    onSelect: () => logout.mutate(),
                  },
                ]
              : [
                  {
                    key: 'profile',
                    label: t('profileAndAccount', 'Profile & Account'),
                    icon: 'pen',
                    onSelect: () => nav(paths.settingsProfile),
                  },
                  {
                    key: 'logout',
                    label: t('logOut', 'Log out'),
                    icon: 'logout',
                    destructive: true,
                    divider: true,
                    onSelect: () => logout.mutate(),
                  },
                ]
          }
        />
      </div>
    </aside>
  );
}
