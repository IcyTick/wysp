# 04 — Architecture & folder structure

## Monorepo (pnpm workspaces, TypeScript everywhere)

```
wysp/
├─ apps/
│  ├─ web/                 @wysp/web  — React 19 + Vite 7 + Tailwind 4 + React Router 7 + TanStack Query 5 + Zustand 5
│  └─ api/                 @wysp/api  — NestJS 11 + Prisma 6 + PostgreSQL 16
├─ packages/
│  └─ shared/              @wysp/shared — enums/constants/types used by both apps (built to dist/)
├─ docs/                   analysis, routes, design system, architecture, status
├─ docker-compose.yml      local PostgreSQL
├─ eslint.config.mjs · .prettierrc.json · .editorconfig · tsconfig.base.json · pnpm-workspace.yaml
└─ .env.example            (+ apps/*/.env.example)
```

## Frontend — feature-sliced

```
apps/web/src/
├─ app/
│  ├─ App.tsx
│  ├─ providers/           QueryProvider · ThemeProvider · index (AppProviders)
│  └─ router/              paths.ts (URL source of truth) · router.tsx
├─ layouts/                AuthLayout · AppShellLayout (real shell built in Phase 2)
├─ features/               one folder per product area — owns its UI, data and types
│  ├─ auth/ onboarding/ tasks/ today/ upcoming/ completed/ search/
│  ├─ projects/ groups/ inbox/ settings/ more/
│  └─ <feature>/{ pages/ components/ hooks/ api/ types/ }
├─ shared/                 cross-feature code only (no feature imports)
│  ├─ ui/                  design-system components (Button, TextField, Alert, Toast, Modal, …)
│  ├─ api/client.ts        fetch wrapper (+ ApiError)
│  ├─ hooks/ lib/ types/   (lib/cn.ts today)
├─ stores/                 Zustand — client-only UI state (theme, sidebar, motion)
├─ styles/index.css        Tailwind + design tokens
└─ assets/                 logo/spirit reference art
```

Conventions

- **Server state → TanStack Query** (`features/*/api` exports query keys, `useXQuery`, mutations with optimistic update + Undo toast). **Client/UI state → Zustand.** URL state → router.
- Dependency direction: `app → layouts → features → shared`. Features never import each other except via `tasks` (task row/panel are reused by today, upcoming, projects, search, completed → they live in `features/tasks`).
- Alias `@/` → `src/`. Components are named exports; tokens through Tailwind semantic classes (`bg-surface`, `text-ink-muted`) — **no raw hex in components**.
- Guest mode: a `LocalTaskRepository` implementing the same interface as the API repository (device-local persistence), selected at runtime by session state. Introduced in Phase 2 with tasks.

## Backend — modular NestJS

```
apps/api/
├─ prisma/schema.prisma    draft data model (not migrated)
└─ src/
   ├─ main.ts              global prefix /api, CORS, shutdown hooks
   ├─ app.module.ts        ConfigModule (validated env) + PrismaModule + feature modules
   ├─ config/env.ts        fail-fast env validation
   ├─ prisma/              global PrismaService/Module
   ├─ health/              GET /api/health
   ├─ common/              guards, decorators, filters, pipes (as needed)
   └─ modules/
      ├─ auth/  users/  tasks/  projects/  groups/  invitations/  search/  settings/
      └─ <module>/{ *.module.ts, *.controller.ts, *.service.ts, dto/, tests }
```

Conventions: controllers thin, services own rules (incl. **permission checks: Admin manages members/group tasks; Member updates assigned tasks only; personal data private**), DTO validation at the edge, Prisma only inside services/repositories. Errors map to plain-language messages (matches the "Couldn't load your tasks" tone).

## Data model (draft; derived from screens)

User (profile + settings flags) · PasswordResetToken · Group · GroupMember(role) · GroupInvitation(status) · Project(owner **or** group, colour, status, unique name per owner/group) · Task(status, priority, dueAt/hasDueTime, category, project?=Inbox, group?, creator, assignee) · Subtask · Tag/TaskTag. Guest tasks are **not** stored server-side.

## Tooling

| Concern     | Choice                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------ |
| Package mgr | pnpm 10 workspaces, Node ≥ 22                                                                                |
| TypeScript  | 5.9, strict + `noUncheckedIndexedAccess`; shared `tsconfig.base.json`; web uses project refs (app/node)      |
| Lint/format | ESLint 9 flat config (typescript-eslint, react-hooks, react-refresh) · Prettier 3 (+ Tailwind class sorting) |
| Build       | `shared` (tsc) → `api` (nest build) / `web` (tsc -b + vite build); `pnpm -r` handles order                   |
| Env         | `.env.example` at root, `apps/api`, `apps/web`; real `.env` git-ignored                                      |
| DB          | `docker compose up -d postgres` → `pnpm db:migrate`                                                          |

Version note: newer majors exist (Vite 8, Nest 12, Prisma 8 RC, TypeScript 7, ESLint 10). I pinned the **proven stable majors above**; upgrading is a separate, low-risk task if you prefer.
