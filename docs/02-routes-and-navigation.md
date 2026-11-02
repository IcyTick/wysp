# 02 — Route & navigation structure

Implemented as placeholders in `apps/web/src/app/router/router.tsx`; URLs live in `paths.ts`.

## Route tree

```
/                              → redirect /today
├─ AuthLayout (no sidebar)
│  ├─ /welcome                  onboarding: "How would you like to start?"
│  ├─ /signup                   Sign up
│  ├─ /login                    Log in
│  ├─ /forgot-password          Reset your password
│  └─ /forgot-password/sent     Check your inbox
└─ AppShellLayout (sidebar / bottom nav)
   ├─ /inbox                    (no screenshot — reserved)
   ├─ /today                    ?task=:id
   ├─ /upcoming                 ?view=list|calendar &date=YYYY-MM-DD &task=:id
   ├─ /completed                ?range=…&project=…
   ├─ /search                   ?q=…&type=all|tasks|projects&status=…&priority=…&project=…&tag=…&date=…&sort=…
   ├─ /more                     mobile-only hub
   ├─ /tasks/new                Add task      (?due=…&project=…&from=/today)
   ├─ /tasks/:taskId/edit       Edit task
   ├─ /projects                 list
   │  ├─ /projects/new
   │  ├─ /projects/:projectId   detail          ?task=:id
   │  └─ /projects/:projectId/edit
   ├─ /groups                   list / current group
   │  ├─ /groups/new
   │  ├─ /groups/:groupId       group workspace (admin or member view)
   │  └─ /groups/:groupId/invite
   └─ /settings                 (desktop: all cards; mobile: index)
      ├─ /settings/profile      (mobile drill-in; desktop shows inline)
      └─ /settings/notifications
```

## Rules

- **Pages are paths; panels are search params.** Task details, calendar date, filters and search query are URL state so back/forward, deep links and refresh work, and the 400 px panel (desktop) / sheet (mobile) is one component driven by `?task=`.
- **Overlays are not routes:** SearchDialog (⌘K), TaskComposer (Q), Delete/Discard modals, filter Drawer, toasts.
- **Form pages** (`/tasks/new`, `/projects/new`, …) are real routes as shown in the designs (full page with sticky mobile footer) and guard unsaved changes with the "Discard your changes?" confirmation.
- **Guest vs account**: same routes. Guest data is device-local; auth routes redirect into the workspace when a session or guest mode exists. Role gating (Admin/Member) is enforced in UI **and** API.
- **Collapsed sidebar** (76 px) is a persisted UI preference (`ui.store`), not a route (Upcoming's specimen shows it collapsed).

## Navigation

| Surface                       | Items                                                                                          |
| ----------------------------- | ---------------------------------------------------------------------------------------------- |
| Desktop sidebar (240 / 76 px) | **Add task** · Search ⌘K · Inbox · Today · Upcoming · Projects · Groups · Completed · Settings |
| Sidebar extras                | MY PROJECTS (coloured dot + count), Collapse sidebar, user card (name + workspace)             |
| Mobile bottom nav             | Today · Inbox · Upcoming · **More**                                                            |
| Mobile More hub               | Projects · Groups · Completed · Search · Settings (+ profile card)                             |
| Mobile header                 | logo · search · filters · avatar                                                               |
| Top bar (desktop)             | breadcrumb "My workspace / {Page}" · panel toggle · overflow menu                              |

Sidebar highlight: nested routes keep the parent item active (e.g. `/projects/:id/edit` → Projects; `/tasks/*` → the list the user came from).
