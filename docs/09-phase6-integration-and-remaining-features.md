# 09 — Phase 6: Frontend Integration and Remaining Features

Phase 6 connects all remaining screens, interactions, and backend APIs across WYSP. All temporary placeholder screens and mock data have been replaced with production-ready implementations matching the original screenshot inventory and design system.

## 1. Features & Screens Delivered

### Settings & Account Management (`/settings`, `/settings/profile`, `/settings/notifications`)

- **Backend API:**
  - `GET /api/v1/users/me/settings`: returns user preferences (`theme`, `dueReminders`, `groupAssignments`, `reduceMotion`, `alwaysShowFocus`, `keyboardShortcuts`, `timeZone`). If no settings row exists, initializes defaults.
  - `PATCH /api/v1/users/me/settings`: updates user preferences with validation and persistence in PostgreSQL `UserSettings`.
  - `PATCH /api/v1/users/me`: updates user profile (`name`, `email`), enforcing email uniqueness (`EMAIL_TAKEN` conflict check) and input validation.
- **Frontend Desktop Layout (`/settings`):**
  - Two-column responsive card layout matching `settings.png`:
    - **Appearance:** `SegmentedControl` (Light / Dark / System) with real-time theme sync and persistence.
    - **Notifications:** toggles for Due reminders and Group assignments.
    - **Comfort & accessibility:** toggles for Reduce motion and Visible keyboard focus.
    - **Profile:** Name and Email fields, Save profile button with validation and conflict alerts, success confirmation.
    - **Account & storage:** "Signed in as {name}", synchronization note, Log out action with session invalidation, guest-mode note.
- **Frontend Mobile Layout:**
  - Main Settings index (`/settings`):
    - Profile drill-in link card (Avatar, name, "Personal workspace", chevron).
    - Notifications drill-in link card with live summary.
    - Appearance segmented toggle with system sync note.
    - Comfort & accessibility switches with "With an external keyboard" navigation guide card.
    - Full-width Log out button.
  - **Edit profile drill-in (`/settings/profile`):**
    - Mobile form with back navigation to `/settings`, helper texts ("Your real name helps teammates recognise you", "Used for notifications and account recovery"), Cancel and Save profile buttons with unsaved changes guard.
  - **Notifications drill-in (`/settings/notifications`):**
    - Mobile toggles for Due reminders and Group assignments with dynamic "Preferences saved" banner and recipient email address indicator.

### Completed Tasks (`/completed`)

- **Backend API:**
  - Powered by existing `/api/v1/tasks` with `status: ['DONE']`, sorting by `completed` date, project filter support, and task restoration via `POST /api/v1/tasks/:id/restore`.
- **Frontend (`/completed`):**
  - **Header & Filters:** date eyebrow, "Completed" title, subtitle, "All projects" dropdown selector, "Newest completed first" / "Oldest completed first" sort menu.
  - **Day Groups:** tasks dynamically grouped by completion date ("Today · {date}", "Yesterday · {date}", "{date}"), each with collapsible accordion count.
  - **Task Rows:** solid cyan completed checkmark icon, strikethrough/ink-muted title, completion timestamp, project name, "Completed" label.
  - **Actions:**
    - Inline "Restore" button: moves task back to To Do and shows Undo toast with keyboard shortcut (`⌘Z`).
    - Row menu `...`: "Restore task", "Delete task…" (opens `ConfirmDeleteDialog` modal with soft delete and Undo toast).
    - Clicking any row opens the shared `TaskDetailPanel` via URL query param (`?task=:id`).
  - **Desktop Aside Panel:** "Restore a task" explanatory card with `⌘Z · Undo last action` keyboard hint.

### Search (`/search`)

- **Backend API:**
  - Queries tasks across title, description, category, and tags via `GET /api/v1/tasks?q=...`
  - Queries projects across name and description via `GET /api/v1/projects?q=...`
- **Frontend (`/search`):**
  - **Global Shortcut:** `⌘K` / `Ctrl+K` keylistener in `AppShellLayout` triggers search navigation from anywhere in the app.
  - **Search Input:** large rounded search bar with search icon, clear button (`x`), and instant URL param synchronization (`/search?q=...`).
  - **Entity Tabs:** filter between `All · {count}`, `Tasks · {count}`, and `Projects · {count}`.
  - **Filter Row:** Status (All, To Do, In Progress, Done), Priority (All, High, Medium, Low), Project (All, specific), Tags (All, specific), Date (All, Overdue, Today, Upcoming, None), Sort (Relevance, Due date, Created, Title).
  - **Results Presentation:**
    - **Tasks Section:** items with status indicator, title, project badge, subtask progress, tags, priority, and `↵` action indicator.
    - **Projects Section:** items with folder icon, title, description, open tasks count, and `↗` link to `/projects/:id`.
  - **Keyboard Navigation:** `↑` and `↓` arrow keys cycle active selection through all matching tasks and projects; `Enter` opens the active item; `Esc` clears or unfocuses.
  - **Footer:** guidance bar explaining keyboard navigation and stating that completed tasks are included.
  - **Mobile:** full-screen search view with Cancel button in header.

### Mobile More Hub (`/more`)

- **Frontend (`/more`):**
  - Dedicated mobile navigation center (<768px):
    - Profile card: avatar, user name, email address, "Personal workspace" badge.
    - Five navigation links with titles, subtitles, and icons:
      1. **Projects:** "Organise tasks into workstreams" (`/projects`)
      2. **Groups:** "Collaborate with others in shared spaces" (`/groups`)
      3. **Completed:** "Review finished work and restore tasks" (`/completed`)
      4. **Search:** "Find tasks, projects, and notes" (`/search`)
      5. **Settings:** "Theme, notifications, profile, and account" (`/settings`)
    - Log out button.
  - `BottomNav` highlights the "More" tab whenever the user is on `/more` or within any of its destination pages (`/projects`, `/groups`, `/completed`, `/search`, `/settings`).
  - Automatically redirects to `/today` if accessed on desktop viewports.

### Onboarding & Authentication Polish

- **Welcome Page (`/welcome`):**
  - Mascot spirit hero illustration (`wysp-spirit.svg`), header with logo, workspace label, and `ThemeToggle`.
  - Three-step onboarding overview ("1 Choose your start · 2 Capture a first task · 3 Settle into your flow").
  - Step 1 option cards: "Continue as guest" (direct entry to workspace), "Log in", "Sign up".
  - Step 2 fast capture preview ("A date, time, or #project — just type it.") showcasing WYSP micro-syntax.
  - Calm footer ("Your space. Your pace.").
- **Password Reset Flow (`/forgot-password` & `/forgot-password/sent`):**
  - `/forgot-password`: Email field, validation, "Send reset link" calling `POST /api/v1/auth/forgot-password`, "Back to log in" link.
  - `/forgot-password/sent`: Success alert banner "Reset link requested", email recipient feedback, "Send reset link again" action, "Back to log in" link.

---

## 2. Verification

| Check                                                            | Result                                                              |
| ---------------------------------------------------------------- | ------------------------------------------------------------------- |
| TypeScript Typecheck (`packages/shared`, `apps/api`, `apps/web`) | ✅ Pass (0 errors)                                                  |
| ESLint check (`apps/web`, `apps/api`)                            | ✅ Pass (0 errors)                                                  |
| Prettier formatting check                                        | ✅ Pass (100% formatted)                                            |
| Backend Unit Tests (`apps/api/src`)                              | ✅ **20/20** tests passed (including new `UsersService` test suite) |
| Production Builds (`apps/web` Vite + `apps/api` Nest)            | ✅ Pass                                                             |
| Responsive Layouts (1440px desktop, 820px tablet, 390px mobile)  | ✅ Verified across all routes                                       |
| Placeholder Removal                                              | ✅ `PagePlaceholder` and `authPage` fully removed from `router.tsx` |
