# CR #1 • Task priority validation

Candidate for v0.3.0, tested 2026-12-17 against v0.2.1 (2d22e94).
Node 24.18.0, Chrome desktop, PostgreSQL 16, isolated seeded database.

| Check | Result |
| --- | --- |
| Create with default priority | PASS. Guest form saved MEDIUM. An authenticated POST without priority independently stored MEDIUM in PostgreSQL. |
| Edit Medium to High | PASS. Guest edit form started at MEDIUM and showed High in the reloaded task list. PATCH persisted HIGH in PostgreSQL and GET returned HIGH for the same ID. |
| Upgrade | PASS. Created one task in each store on v0.2.1. Compared full records after switching versions. Both retained MEDIUM and matched snapshots. No schema or API changes. |
| Phase 2 | 32/32 via pnpm test:phase2. Separate API domain smoke suite 15/15. |
| Web unit tests | 52/52 via pnpm --filter @wysp/web test |
| ESLint | Passed on changed scripts and TypeScript files |

## Phase 2 browser rerun

Exercised all 17 scenarios in the Phase 2 browser form using temporary Chrome profiles and Puppeteer. These observations are separate from the automated suite counts.

- FS 01–07 passed. Today, list, create with dates and times, detail, edit, completion and confirmed menu deletion.
- FS 08–10 passed. Empty title and reversed dates blocked with feedback. The native date field rejected February 31 before submission.
- REL 01–03 passed. Reload retained creation, edits and completion, and the deleted row stayed absent.
- Interaction checks passed. English to Persian switched to RTL and survived reload. Dropping outside trash preserved the row count. Dropping into trash reduced it from three to two and showed the deletion toast.

## Reproduce the priority checks

The old login flow timed out because the web client starts in guest mode (#3). Guest data stays in browser storage. The new script runs the browser and authenticated API checks separately. It does not claim that a guest edit writes to PostgreSQL.

1. Use a disposable seeded database named wysp_cr1_ followed by digits on the wysp-postgres container. Point the API DATABASE_URL at it on port 5432. Run the API on localhost port 3000 and Vite on localhost port 5173.
2. Set VERIFY_DB to the database name and CHROME_PATH to the Chrome executable. Keep a copy of apps/web/scripts/verify-priority.mjs alongside the web dependencies when running the older tag.
3. With v0.2.1 served, run node apps/web/scripts/verify-priority.mjs baseline 8173. Use a fresh numeric run ID for each pair.
4. Serve the candidate against the same database and run node apps/web/scripts/verify-priority.mjs candidate 8173. Keep the same temporary Chrome profile and snapshot between runs.

The baseline and candidate share identical API and Prisma sources. The API stayed running throughout. The final main build still requires a separate post-merge run.