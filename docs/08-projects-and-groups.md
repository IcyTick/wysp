# 08 — Projects and Groups (Phase 5)

Two separate feature modules (backend `modules/projects`, `modules/groups`; frontend `features/projects`, `features/groups`) connected to the task system. Pages built: **Projects** (list), **Project details**, **Add / Edit project**, **Groups** (workspace), **Create group**, **Invite members**, **Accept invitation**.

## API (`/api/v1`, session cookie, OpenAPI at `/api/docs`)

**Projects** — `GET /projects` (Active/Archived/All, `q`, `sort`=updated|name|created, `preview=true` adds each project's next 3 open tasks) · `GET /projects/counts` (the `Active · 4` / `Archived · 2` chips) · `POST` · `GET /projects/:id` (progress + stats) · `PATCH` (edit, archive/unarchive) · `DELETE` (tasks move to the **Inbox**; returns `{movedToInbox}`).
**Groups** — `GET /groups` · `POST` · `GET /groups/:id` (members, pending invitations) · `PATCH` · `DELETE` · `PATCH /groups/:id/members/:userId` (role) · `DELETE …/members/:userId` (remove, or leave yourself) · `POST/DELETE /groups/:id/invitations[/:id]`.
**Invitations (invitee side)** — `GET /invitations/mine` · `POST /invitations/preview` · `POST /invitations/accept` (link token) · `POST /invitations/:id/accept|decline` (in-app).

## Rules (all enforced in the backend, tested)

| Area           | Rule                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Projects       | Admins of the workspace create/edit/archive/delete; members read. Name 1–80 chars, **unique per workspace, case-insensitive** (field-level 409 _"This project name is already in use."_; DB unique index is the safety net). Colour and status validated.                                                                                                                                                                   |
| Project delete | Never deletes work: **all** its tasks (open, completed, even soft-deleted) move to the Inbox in one transaction; the dialog says how many.                                                                                                                                                                                                                                                                                  |
| Archive        | Hides the project from Active lists and, via the existing project-status filter, its tasks from default task views.                                                                                                                                                                                                                                                                                                         |
| Groups         | Creator becomes Admin. Edit/delete: admins, never a personal workspace. Non-members get **404** on everything (existence is not revealed).                                                                                                                                                                                                                                                                                  |
| Members        | Emails are visible to **admins only**. Admins change roles and remove members; anyone may leave (not a personal workspace). **Last admin** can't be demoted/removed/leave while others remain (`LAST_ADMIN` 409; DB trigger is the net). Removing/leaving **unassigns that person's tasks**; the last member leaving deletes the group.                                                                                     |
| Invitations    | Admins invite by email (role Member/Admin); personal workspaces can't be shared; existing members → `ALREADY_MEMBER`; one row per (group,email) — re-inviting issues a fresh token and kills the old link. Token stored only as a hash; expires in 7 days. **Access begins only after acceptance**, and only by the invited email (403 otherwise; others' invitation ids are 404). Admins can cancel; invitees can decline. |
| Tasks ↔ groups | Task API already took `groupId`; now the UI uses it: admins create/assign (assignee must be a member), members change only the **status** (and tick subtasks) of tasks assigned to them. UI hides controls the API would refuse (`useWorkspaceRole`, `useTaskAccess`) — the API remains the authority.                                                                                                                      |

## Frontend notes

- **Projects list** (per `projects.png`): eyebrow, "Project added" success alert (carried in router state), Active/Archived/All chips **with counts**, sort menu, search, a section per project (colour dot, description, "n of m tasks complete", next 3 open tasks, **Edit project**); empty projects say _"No tasks yet. Add the first task from Project Details."_ Mobile: each project becomes a card.
- **Project details**: header, status/in-progress/next-due badges, **progress bar** ("4 of 12 tasks complete · 8 open"), task filter bar, tasks grouped by **category**, a collapsed **Completed tasks** section, "Add a task to this project" (project preselected), and the shared task panel/sheet. Menu: archive/restore, delete (with where-tasks-go dialog).
- **Add/Edit project**: one form with live **Project preview**, 4 colour swatches (✓ + name, not colour-only), workspace select (personal + groups you administer), unsaved-changes guard.
- **Groups**: chips (groups · Personal workspace · Invite members), group card with Add task, members with an admin menu (make admin/member, remove), group projects, "Your membership → Leave group", **Assigned to you** (with To Do / In Progress / Done buttons) and **Assigned tasks**; members see the _Member permissions_ callout. `/groups` and `/groups/:id` are the same component.
- **Create group** (name, description, "You'll be the group Admin", "Shared, not mixed together" aside) and **Invite members** (email, role cards with what each role can do, pending list with cancel, "Invitation sent" alert).
- Form pages are **immersive on mobile** (no bottom nav; back link; sticky 44 px action bar), like Add task.

## Verification

- **Backend: 119 tests** on real PostgreSQL (+28): validation, duplicates, progress/preview counts, archive effects, delete → Inbox, the full admin/member/outsider matrix for projects and groups, the whole invitation lifecycle (invite, re-invite, accept by id/token, wrong email, decline, revoke, expiry), role changes, last-admin protection, remove/leave side effects, email visibility.
- **Browser e2e, 42 checks (admin and member in separate browsers), repeated:** every create/edit/delete/invite/role/leave action is read back from PostgreSQL; plus validation errors, duplicate-name error, unsaved guard, delete dialog focus on Cancel, wrong-account invitation, member view without admin controls (and the API refusing a member's task create), and 1440/820/390 layout checks (no overflow, immersive forms, sticky 44 px bars, mobile add-project and invite flows). Phase 4's 44 task checks were re-run: no regression.
- Run: `pnpm db:seed` → `pnpm dev` → `pnpm --filter @wysp/web verify:groups` (needs a fresh seed each time; screenshots → `apps/web/verification/groups`).

## Bugs found by this verification (fixed)

1. Seed invitation tokens were 14 chars, shorter than the API's own minimum (real tokens are 43) — the link flow failed.
2. **Deleting from a form with unsaved edits was blocked by the "Discard your changes?" guard** — fixed for projects, and the same latent bug on **Edit task** (Phase 4).
3. Mobile project header clipped the **Add task** button; empty projects showed "No tasks yet" twice.
4. Test-harness issues only: stale DB when Postgres wasn't up, a query that counted the group's same-named project.

## Not in this phase / known limits

Priority filter on the Projects screen and "Manage tasks" in the admin menu (the design's task list is the group task list itself); Completed, Search, Settings, More pages and onboarding/forgot-password UI; projects can't move between workspaces; **emails aren't verified at sign-up**, so invitation security rests on the secret link plus matching the invited address (real mail sending is still the console logger). The production bundle triggers Vite's >500 kB warning (code-splitting is a later optimisation). `prisma migrate` was not needed this phase (no schema change).
