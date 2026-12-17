# 07 — Task management (Phase 4)

Backend + frontend, real API, persisted in PostgreSQL. Product pages built: **Today, Inbox, Upcoming (list + calendar), Add task, Edit task**, with task details, completion/priority/status controls, subtasks, tags, search, filtering, sorting and pagination.

## Prerequisite added: sign-in

Every task call needs a session, and no login UI existed. I built the minimum: **Log in** and **Sign up** pages (matching `sign_in.png`), a route guard (`RequireAuth`), session restore (`GET /users/me`), and **Log out** (account menu). Not built: onboarding, forgot/reset password UI, "Continue as guest".

## API (all under `/api/v1`, session cookie, documented at `/api/docs`)

| Endpoint                                                 | Purpose                                                                                                            |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `GET /tasks`                                             | list with filters, search, sort, **pagination** (`page`, `pageSize` ≤ 200 → `{items,total,page,pageSize,hasMore}`) |
| `POST /tasks` · `GET/PATCH/DELETE /tasks/:id`            | create (incl. tags, initial subtasks) · details · partial edit (`null` clears) · **soft** delete                   |
| `POST /tasks/:id/complete` · `/restore` · `/undelete`    | mark done · reopen · undo delete (7-day window)                                                                    |
| `POST /tasks/:id/subtasks` · `PATCH/DELETE …/:subtaskId` | add · rename/tick/**reorder (renumbered, no ties)** · delete; each returns the updated task                        |
| `GET /projects?status=ACTIVE\|ARCHIVED\|ALL`             | **Active / Archived / All filter** (default Active); read-only for now                                             |
| `GET /tags`                                              | tags + usage counts                                                                                                |

**List filters:** `status[]`, `priority[]`, `tag[]` (slugs), `q` (title, description, category, tag names; case-insensitive), `projectId` (id or `inbox`), `projectStatus` (Active/Archived/All), `due` = `overdue|today|upcoming|none` (relative to the caller's `today`), `dueFrom`/`dueTo` (calendar months), `hideCompleted`, `assigneeId` (`me|none|id`), `groupId`. **Sort:** `due` (undated last in both directions), `priority`, `title`, `created`, `completed` + `order`; always tie-broken by `createdAt,id` so pages never overlap or skip.

## Task priority

Tasks support **High**, **Medium**, and **Low** priority, with **Medium** as the default. The Add/Edit form persists priority with the other task fields; the task details panel and each task row provide quick priority changes. Priority is also available as a list filter/sort and as a batch action. Labels are localized in English and Persian, and updates use the same version-checked task mutation as other inline edits.

**Decisions**

- **Offset pagination** (`page/pageSize/total`), not cursors: the UI needs totals ("Overdue · 2", "Show 3 tasks") and lists are small. (Supersedes the cursor note in docs/06.)
- **Soft delete** (`Task.deletedAt`, migration `…_task_soft_delete`) so the designs' "restore with Undo" is real: subtasks and tags survive.
- Archived-project tasks are hidden by the default **Active** filter; Inbox (no project) tasks always match Active/All; an explicit `projectId` overrides the status filter.
- A task's `status` and `completedAt` stay consistent (DB CHECK + service): completing is idempotent, restoring clears it.
- Permissions (from `policies.ts`, enforced in the service, tested): **personal workspace** = full control for the owner; **groups** — Admin: everything; Member: read, change **status** (and tick subtasks) of tasks **assigned to them** only; non-members get **404**. Assignees must be members (friendly 400 + DB composite FK).

## Frontend structure

`features/tasks/` — `api/` (typed client) · `hooks/` (TanStack Query: infinite lists, mutations that refresh lists/counts; `useTaskActions` = every action + toasts with **Undo**; `useOpenTask` = `?task=`) · `lib/` (`useTaskFilters`: filters/sort/search live in the **URL**; display + date helpers) · `components/` (`TaskRow`, `TaskSection`, `TaskDetailPanel`, `SubtaskList`, `TaskForm` (one form for Add **and** Edit), `TaskFilterBar`, `CalendarGrid`, `QuickCapture`, `TagInput`) · `pages/`.
**Desktop/mobile without duplicated logic:** one component per concept, layout via CSS breakpoints. Detail = inline 400 px panel ≥1280, bottom sheet below. Filters = chips (Upcoming) / one "Filter" button (Today, Inbox) / "Filters" sheet on mobile — all three render the same options from the same URL state. Add/Edit pages hide the bottom nav on mobile and use a sticky action bar (44 px targets).

**States:** loading (skeleton rows keep geometry), empty (spirit + next step; filtered-empty offers _Clear filters_), error (plain language + **Retry**), success toasts, inline field errors (client rules mirror the API; server field errors map back onto fields), unsaved-changes guard (route change, refresh, Cancel), destructive confirmation (Cancel focused).

## Verification

- **Backend:** 91 tests on real PostgreSQL (+31 for tasks: CRUD, validation, every filter and sort, pagination, soft delete/undo, subtasks, tags, the full Admin/Member/outsider matrix, projects filter).
- **End to end (real API + PostgreSQL + browser), 44 checks, run twice, stable:** login/logout; Add task (all fields, tags, project, due date/time) **then the row is read back from PostgreSQL**; client validation; details panel; priority defaults to Medium, can be set in the form and changed from the row and detail controls; priority/status/subtask changes persisted; Edit + unsaved guard; complete + Undo; delete + Undo; search; empty state; **API-failure error state + Retry**; Inbox capture; Upcoming list grouping, **Active/Archived/All filter**, sort; calendar grid + month navigation + day selection; **pagination** ("Show more", 55 tasks); responsive checks at 1440/820/390 (no overflow, bottom nav, sheets, 44 px targets, mobile filter sheet, full mobile add flow); no console errors.
- Run it yourself: `pnpm db:seed`, `pnpm dev`, then `pnpm --filter @wysp/web verify:tasks` (screenshots → `apps/web/verification/tasks`).

## Bugs found by this verification (all fixed)

1. `oneOf()` returned `null` for absent URL params → React `null` select warning and a wrong filter state.
2. Nested `<form>` (subtasks inside the Edit form) → invalid HTML; replaced with a keyboard handler.
3. Log out did nothing visible: `queryClient.clear()` detached the session observer.
4. Toasts covered the detail panel's controls → placed bottom-left over the list, as in the Today design.
5. Dialog **Close** button was mispositioned (tooltip over the title) — present since Phase 2.
6. Mobile detail sheet repeated its title, nested a card and overflowed the priority control.
7. Seed's archived project/tasks silently didn't exist (my edit didn't apply), so the Active/Archived filter had nothing to prove it — fixed and now asserted.

## Not in this phase (by scope)

Completed page (its **Restore** works from Today rows), Search page, Projects and Groups UI, group task screens, project CRUD, onboarding/forgot-password UI, guest mode. Seeded Brand-team tasks exist in the database and are enforced by the API but have no screen yet. Date entry uses the browser's native date/time inputs (not the Components sheet's custom DatePicker).
