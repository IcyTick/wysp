# 05 — Phase 2: design system & application shell

## Components (`apps/web/src/shared/ui`, barrel `@/shared/ui`)

| Component                                   | Notes                                                                                                                                 |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`                                    | primary · secondary · danger · ghost; leading/trailing icon; `loading` ("Saving…", solid); 42/44px                                    |
| `IconButton`                                | requires `label` (aria-label + tooltip); outline · ghost · primary                                                                    |
| `TextField`, `TextArea`, `Select`           | label, required `*`, helper, **error with icon + text**, password/end adornment; native select for mobile UX                          |
| `Checkbox`                                  | `square` (forms) and `circle` (task completion) shapes; visible keyboard focus                                                        |
| `Switch`, `SegmentedControl`, `ThemeToggle` | radio/switch semantics; selected shows ✓                                                                                              |
| `DropdownMenu`                              | keyboard: ↓ opens, arrows/Home/End, Esc closes + restores focus, outside click; ✓ for selected, destructive item                      |
| `Badge`, `Card`, `Alert`, `Avatar`, `Kbd`   | Card supports `selected` (cyan ring) and `interactive`                                                                                |
| `Dialog`                                    | native `<dialog>` (focus trap, Esc, inert page); `dialog` or mobile bottom `sheet`; tones; actions stack on mobile with Cancel on top |
| `Tooltip`                                   | hover **and** focus; `aria-describedby`                                                                                               |
| `Spinner`, `Skeleton`                       | static unless motion allowed                                                                                                          |
| Icons                                       | one library (lucide), registry `icon-registry.ts`, `<Icon name size>`; sizes 16/20/24, stroke 1.5                                     |
| `Logo`, `LogoMark`                          | official SVG, theme-independent                                                                                                       |

## Layouts (`apps/web/src/layouts`)

`AppShellLayout` (Sidebar · TopBar · MobileHeader · BottomNav · skip link) · `AuthLayout` · page kit: `PageContainer`, `PageHeader` (date eyebrow · display title · subtitle · actions), `SplitLayout` (inline 400px panel ≥1280, sheet below), `FormPageLayout`, `PagePlaceholder`, `TopBarActions` (portal so pages add their own top-bar actions, e.g. Inbox's Search/Sort/Filter, without the shell knowing features).

## Routing

Routes carry `handle: { title, nav }` → breadcrumb, `document.title`, active nav (nested routes keep parent highlighted; "More" stays active in its destinations). Dev-only `/_design` renders every component/state (excluded from production builds).

## Verification (`pnpm --filter @wysp/web verify:layouts`, needs dev server)

Headless Chromium at **1440 (desktop) · 820 (tablet) · 390 (mobile)** on `/inbox /today /welcome /_design`: no horizontal overflow, 240/76px sidebar, bottom nav only on mobile, 42/44px controls, dialog focus + Esc, dropdown keyboard, no console errors, plus light-theme and dialog screenshots (`apps/web/verification/`).
