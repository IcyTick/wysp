# WYSP

_A little light for what's next._ TypeScript monorepo: React/Vite web app + NestJS/Prisma/PostgreSQL API.

**Status:** Phase 4 (task management) done — see docs/07. Phase 3 (backend foundation) done — see [`docs/IMPLEMENTATION_STATUS.md`](docs/IMPLEMENTATION_STATUS.md). Auth + schema exist; product endpoints start in Phase 4.

## Quick start

```bash
corepack enable            # or: npm i -g pnpm@10
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
pnpm db:up                 # PostgreSQL 16 via Docker  (no Docker? any Postgres ≥14 + DATABASE_URL)
pnpm db:generate           # Prisma client
pnpm db:migrate            # create the schema
pnpm db:seed               # optional dev data: jamie.lee@seed.wysp.test / wysp-dev-password
pnpm --filter @wysp/shared build
pnpm dev                   # web :5173  ·  api :3000  (docs: http://localhost:3000/api/docs)
```

Backend details, schema, access rules and API conventions: [`docs/06-backend-foundation.md`](docs/06-backend-foundation.md).

| Script                               | What                                    |
| ------------------------------------ | --------------------------------------- |
| `pnpm check`                         | format check + lint + typecheck + build |
| `pnpm lint` / `pnpm format`          | ESLint / Prettier                       |
| `pnpm db:migrate` / `pnpm db:studio` | Prisma migrate dev / Studio             |

## Docs

1. [Screenshot analysis & screen inventory](docs/01-screenshot-analysis.md)
2. [Routes & navigation](docs/02-routes-and-navigation.md)
3. [Design system](docs/03-design-system.md)
4. [Architecture & folder structure](docs/04-architecture.md)
5. [Phase 2: design system & shell](docs/05-phase2-design-system-and-shell.md)
6. [Backend foundation](docs/06-backend-foundation.md)
7. [Task management](docs/07-task-management.md)
8. [Implementation status](docs/IMPLEMENTATION_STATUS.md)
