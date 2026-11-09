# WYSP — Implementation status

| Phase                                 | State                                            |
| ------------------------------------- | ------------------------------------------------ |
| 1 — Analysis & project foundation     | ✅ approved                                      |
| 2 — Design system & application shell | ✅ approved                                      |
| 3 — Backend foundation                | ✅ approved                                      |
| 4 — Task management                   | ✅ delivered (re-verified this phase: 44/44 e2e) |
| **5 — Projects and Groups**           | ✅ **complete — awaiting approval**              |
| 6 — next area                         | not started                                      |

## Phase 5 delivered (details: `docs/08-projects-and-groups.md`)

**Backend:** project CRUD with progress/preview/counts and Active/Archived/All; delete moves tasks to the Inbox. Groups with memberships, roles, last-admin protection, leave/remove (unassigns tasks), and a full invitation system (invite, re-invite, accept by link or in-app, decline, revoke, expiry). 20+ new endpoints, all authorization enforced server-side.
**Frontend:** Projects list, Project details (progress, category sections, task panel), Add/Edit project (live preview, colour swatches), Groups workspace (admin and member views), Create group, Invite members, Accept invitation; group-aware Add/Edit task (assignee, group projects/tags) and permission-aware task controls. Shared `useUnsavedGuard`, `SearchField`, `FormActions`, `BackLink`.

## Verification

| Check                                                                                               | Result                                                                                            |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| format, lint, typecheck, build                                                                      | ✅                                                                                                |
| Backend tests (real PostgreSQL)                                                                     | ✅ **119/119** (91 → +28)                                                                         |
| Browser e2e — Projects & Groups, admin + member in separate browsers, DB read-back after each write | ✅ **42/42**, repeated                                                                            |
| Browser e2e — Phase 4 tasks (regression)                                                            | ✅ **44/44**                                                                                      |
| Responsive 1440 / 820 / 390                                                                         | ✅ no overflow; immersive forms with sticky 44 px bars; screenshots reviewed against your designs |
| Console errors                                                                                      | ✅ none                                                                                           |

Real bugs found and fixed: seed invitation tokens shorter than the API minimum; **delete-from-dirty-form was blocked by the unsaved-changes guard** (also on Edit task from Phase 4); clipped mobile header button; duplicated empty-state text.

## Things to know

- No schema/migration change this phase, so nothing new to run with `prisma migrate`.
- Emails are not verified at sign-up (invitation acceptance requires the secret link/in-app card AND the invited email). Real email delivery is still the console logger.
- Not built (by scope): the Projects screen's priority filter, Completed/Search/Settings/More pages, onboarding and forgot-password UI, guest mode.
- Seed data now includes a pending invitation per `seed-invite-token-<name>` token (used by the e2e); re-run `pnpm db:seed` before `verify:*`.

## Next (not started)

Suggested Phase 6: **Completed** + **Search** (backend already supports both), then **Settings** (profile, theme, notifications; `UserSettings` exists), onboarding/forgot-password, and the More hub.

**Stopping here for your approval.**
