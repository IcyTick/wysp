# 03 — Design system specification

Tokens are implemented in `apps/web/src/styles/index.css` (CSS variables, themed by `<html data-theme>`) and
exposed to Tailwind v4 through `@theme inline`. **Colours marked ~ were sampled from screenshot pixels
and must be confirmed against the source design file** (a Figma/token export would replace this guess).

## Colour

Dark values and brand colours were **measured from the screenshots and the supplied logo SVG** (Phase 2). Light values come from the Settings screen. Source of truth: `apps/web/src/styles/index.css`.

| Tailwind token                          | Dark                              | Light                             | Use                                  |
| --------------------------------------- | --------------------------------- | --------------------------------- | ------------------------------------ |
| `bg`                                    | `#0B1020`                         | `#F7F8FC`                         | App canvas                           |
| `sidebar`, `field`                      | `#10172A`                         | `#FFFFFF` / `#F7F8FC`             | Sidebar, input fill                  |
| `surface`                               | `#171F35`                         | `#FFFFFF`                         | Cards, rows, dialogs, buttons        |
| `surface-raised`                        | `#1C2640`                         | `#F2F5FA`                         | Hover/raised, toasts                 |
| `line` / `line-strong`                  | `#28324A` / `#3A4663`             | `#E1E6F0` / `#C3CDDC`             | Dividers, outlines                   |
| `ink` / `-muted` / `-subtle`            | `#F4F6FF` / `#A3ADC5` / `#7B869F` | `#182137` / `#69748C` / `#8A94A8` | Text tiers                           |
| `primary` / `primary-fg`                | `#8DEBFF` / `#0B1020`             | `#8DEBFF` / `#0B1020`             | **Primary action only**              |
| `nav-active` / `-fg`                    | `#1B3043` / `#8DEBFF`             | `#D5ECF2` / `#08647B`             | Active nav, selected option, toggles |
| `accent`, `focus`, `link`               | `#8DEBFF`                         | `#08647B`                         | Switch-on, 2px focus ring, links     |
| `lavender`                              | `#B8A5FF`                         | `#6A55D6`                         | **Project context**                  |
| `amber`                                 | `#FFD98A`                         | `#8A5D00`                         | Completed/personal meta, warning     |
| `danger` / `-bg`                        | `#F0A8B0` / `#442438`             | `#B4233C` / `#FDEFF1`             | Destructive, overdue, errors         |
| `warning-bg` / `success-bg` / `info-bg` | `#30281C` / `#12302F` / `#201C34` | pastel tints                      | Alert fills                          |

Brand mark colours (from the SVG): cyan `#8DEBFF`, lavender `#B8A5FF`, ice `#D9F9FF`, amber `#FFD98A`.
Rule: **cyan = primary action, lavender = project context, explicit text for validation.** Status/priority/overdue always carry icon + label.

## Breakpoints & layout contract

| Name    | Width    | Shell                                                                       | Controls |
| ------- | -------- | --------------------------------------------------------------------------- | -------- |
| mobile  | < 768    | compact header + bottom nav (Today · Inbox · Upcoming · More), 24px gutters | 44px     |
| tablet  | 768–1023 | 76px icon rail (always), top bar, 32px gutters                              | 42px     |
| desktop | ≥ 1024   | 240px sidebar (collapsible to 76px), 44px gutters                           | 42px     |
| wide    | ≥ 1280   | inline 400px task panel (below: bottom sheet / modal)                       | 42px     |

Radii: chip 8 · control 10 · card 12 · dialog 16 · sheet 24. Shadows: `shadow-popover`, `shadow-dialog`, `shadow-toast` (themed). Control height token `--w-control-h` (44 → 42).

## Typography

Family **Inter Variable**, self-hosted via `@fontsource-variable/inter` (no external font request). Measured scale (Tailwind tokens `text-display` 36 · `title` 24 · `heading` 18 · `lead` 16 · `row` 15 · `body` 14 · `meta` 13 · `caption` 12). Previously estimated: page title 28–32 / 1.2 semibold · section/card title 16–18 semibold · row title 15 · body 14 · meta 12–13 (lavender/amber/muted) · eyebrow 11–12 uppercase, +0.04 em tracking (date eyebrow, "TASK DETAILS", "STEP 1 OF 3") · auth H1 on mobile ≈ 28–30.

## Spacing, size, shape

- 4 px base grid. Desktop content gutters ≈ 40–48 px; **mobile gutters 24 px**.
- **Control height 42 px desktop / 44 px mobile** (compact metadata is not a touch target).
- Layout: sidebar **240 / 76**, task panel **400**, list rows ≈ 52–60 px, row gap 8 px.
- Radii (≈): control 10 · chip 8 · card/row 12 · dialog 16 · mobile sheet 24 · pill/avatar full.
- Borders: 1 px `line`; focus/selected adds a 2 px cyan outline. Elevation is mostly tonal (surface steps), shadows only on popovers/dialogs.

## Icons

Outline, ~1.5 px stroke, rounded caps — **lucide-react** matches (list in `01` §5). Sizes 16 / 20 (nav, rows) / 24 (empty, dialogs). Brand: butterfly-like "wysp" mark (lavender → cyan gradient, with small sparkle dots) + lower-case wordmark; official vector mark in `shared/ui/Logo.tsx` (`LogoMark`, `Logo`) from the supplied `WYSP_light_spirit.svg`.

## Component variants (behavioural spec)

| Component | Variants / states                                                                                                                  |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Button    | primary (cyan) · secondary (outlined/dark) · danger (rose tint) · ghost/text · icon (square 42) · loading "Saving…" · disabled     |
| TextField | default · focus (cyan) · error (rose border + message) · helper/count ("Required · 1–80 characters") · password w/ Show toggle     |
| TaskRow   | Default · Overdue (warning icon + "Overdue" text) · Completed (check fill, strike-through, Restore) · Focus (2 px ring) · Selected |
| Alert     | success · info · warning · error — each icon + title + body; dark + light                                                          |
| Toast     | undo-completion · undo-deletion · generic; D bottom-left with ⌘Z hint; M explicit **Undo** button                                  |
| Modal     | destructive (Cancel is safe default, focus starts on Cancel); D inline buttons, M stacked full-width                               |
| Selectors | single-select list with icon + label + ✓ (status, priority, project); searchable for projects                                      |
| Empty     | spirit + one-line headline + next-step CTA (used sparingly)                                                                        |
| Motion    | subtle; honour `prefers-reduced-motion` and the in-app Reduce motion switch (shimmer off)                                          |
