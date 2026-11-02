# WYSP — Implementation status

| Phase                                 | State                                                                                          |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 1 — Analysis & project foundation     | ✅ approved                                                                                    |
| 2 — Design system & application shell | ✅ approved                                                                                    |
| 3 — Backend foundation                | ✅ approved (verified on your machine: Compose, generate, migrate = no drift, health, Swagger) |
| **4 — Task management**               | ✅ **complete — awaiting approval**                                                            |
| 5 — next feature area                 | not started                                                                                    |

## Phase 4 delivered (details: `docs/07-task-management.md`)

**Backend:** tasks CRUD + complete/restore/soft-delete/undo, priorities, due date + time, descriptions, tags, project association, subtasks (add/tick/rename/reorder/delete), ownership + role validation, filtering (status, priority, tag, project, **Active/Archived/All project status**, due buckets, date ranges, assignee, search), sorting, pagination; read-only projects and tags endpoints; one new migration (`task_soft_delete`).
**Frontend:** Today, Inbox (with Quick capture), Upcoming **list + calendar** (month navigation, due-date chips, overdue/completed markers, day panel), Add/Edit task (one shared form), task details (panel/sheet) with completion, status and priority controls and subtasks, search/filter/sort bar (URL state), toasts with Undo, loading/empty/error/success states. Log in / Sign up / Log out added as a prerequisite.

## Verification

| Check                                             | Result                                                                                                         |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check`, `lint`, `typecheck`, `build` | ✅                                                                                                             |
| Backend tests (real PostgreSQL)                   | ✅ **91/91** (60 → +31 task tests)                                                                             |
| Browser end-to-end against real API + PostgreSQL  | ✅ **44/44**, run repeatedly; each write is read back from the database                                        |
| Responsive (1440 / 820 / 390)                     | ✅ no horizontal overflow, nav/sheet/filters/touch targets verified; screenshots reviewed against your designs |
| Console errors                                    | ✅ none on desktop or mobile                                                                                   |

Seven real bugs were found and fixed by this verification (listed in docs/07), including a filter-state `null` bug, nested forms, a Log out that didn't navigate, and a Dialog close button that had been mispositioned since Phase 2.

## Things to know

- **Not verified here:** `prisma migrate` (engine host blocked in my sandbox) — the new `task_soft_delete` migration is two plain SQL statements and is covered by the schema-comparison test; please run `pnpm db:migrate` as before and tell me if it reports drift.
- Date/time inputs are the browser's native pickers, not the Components sheet's custom DatePicker.
- The Completed, Search, Projects, Groups, Settings, More pages and onboarding/forgot-password are still placeholders; group (Admin/Member) task rules are enforced by the API and tested, but have no UI yet.
- Seed dates are relative to the day you run `pnpm db:seed`; re-run it if Today looks empty.

## Next (not started)

Suggested Phase 5: Projects (CRUD pages + the Active/Archived/All filter on the Projects screen) and Completed, since tasks already depend on them; then Groups/invitations, Search, Settings.

**Stopping here for your approval.**
