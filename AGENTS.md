# AGENTS.md

Guide for coding agents and new teammates working in this repository.
`README.md` covers first-time setup; this file covers how to work here.

---

## 1. Hard rules

Non-negotiable. Breaking one of these is a bug even if the code works.

1. **Never install anything.** Do not run `pnpm add`, `pnpm install`,
   `npm install`, `brew install`, or add a dependency on your own initiative.
   If a task genuinely needs a new package, add its version to the `catalog:`
   in `pnpm-workspace.yaml`, reference it as `"catalog:"` in the package's
   `package.json`, and _tell the human to install it_.
2. **Never use `git stash`.** It hides work and loses it silently. If you need
   a clean tree, ask the human to commit to a branch instead.
3. **Follow YAGNI.** Build exactly what was asked. No speculative abstractions,
   no config for cases that don't exist yet, no "while I'm here" refactors.
   The smallest change that fully solves the problem is the correct one.
4. **Never commit.** Humans make every commit. Leave your changes uncommitted
   in the working tree and say what is ready to commit. This also means no
   `git commit`, `git commit --amend`, `git merge`, `git rebase`,
   `git cherry-pick`, `git revert` or `git push`. Where a workflow below says
   "commit", that is the human's step.
5. **Never deploy.** Deploys run from `main` in CI. Do not run `pnpm deploy`,
   `wrangler deploy`, `wrangler secret`, or anything that changes Cloudflare or
   Infisical.
6. **Tests first (TDD).** Every behaviour change starts with a failing test
   that you run and see fail, then the implementation. See §5 "Tests".
7. **Plan before building anything non-trivial.** A new endpoint, a new or
   changed table, or any change spanning more than one app or package starts
   with a short plan in chat: what changes, where, and which tests prove it.
   Stop and wait for the human's agreement before writing code. Bug fixes and
   changes confined to one file skip this, but still start with a failing
   test (rule 6).
8. **Start from current `main`, on the story's own branch.** Before planning
   or building, run `git fetch` and `git rev-list --count HEAD..origin/main`.
   If the branch is behind `main`, is `main` itself, or is named for a
   different story, stop and ask the human to branch or merge (rule 4).
   Branches are `feat/*` (or `fix/*`) and merge into `main` by PR.
9. **Look for existing work before adding a table, procedure or screen.**
   Search `origin/main`, not just the working tree:
   `git ls-tree -r --name-only origin/main packages/db/src/schema packages/api/src`,
   `git show origin/main:<path>`, and `git branch -r` for open work. Extend
   what exists. If a new design would overlap an existing one, raise it in
   the plan before writing code.
10. **Only `packages/api` services touch the database.** `apps/web` never
    depends on `@bmc/db`; it reaches data only through the oRPC client.
    `apps/server` is transport only (Hono, CORS, auth mount, oRPC handlers):
    no business logic there.
11. **Never hand-write API types in the frontend.** Types flow from
    `@bmc/api` (`AppRouterClient`) through oRPC. Import them; never redefine
    request or response shapes in `apps/web`.
12. **Secrets come from Infisical, never `.env` files.** Do not create `.env`,
    `.dev.vars` or `.env.example` files, and never hardcode secrets or base
    URLs. See "Adding an environment variable".
13. **A new table is not usable until the shared dev database has it.** The
    dev Postgres database is shared by everyone. Code that writes to a table
    whose migration is not applied there fails for everyone running the
    branch. This is worst when an existing flow (sign-up, sign-in) gains the
    write. Name every flow that breaks until the migration is applied in the
    hand-off.
14. **Folder-based routing.** Web routes nest as directories under
    `apps/web/src/routes`, not dot-separated file names:
    `_auth/admin/users/index.tsx`, not `_auth/admin.users.tsx`. A segment's
    root is its `index.tsx` (layouts are `route.tsx`); components used by one
    route only live beside it in a `-components/` folder.
15. **Build UI from shadcn.** Use the components in `packages/ui` rather than
    hand-rolling buttons, inputs, dialogs, cards and the like. If the one you
    need is missing, add it with the shadcn CLI (§4), never by hand.
16. **Refactor the UI you touch.** When you change a screen, move it onto
    shadcn components and folder-based routes (rules 14-15) as part of the
    same change. This is the one sanctioned exception to rule 3, but stay
    within the screen you were asked to change.

**Shared dependency versions live in the `catalog:` block of
`pnpm-workspace.yaml`.** Every external dependency is referenced as
`"catalog:"`; bump the catalog, never an individual `package.json`. pnpm
enforces a minimum release age, so a version published in the last day will
not resolve: pick the newest version older than that.

**Declare what you import.** A package's `package.json` must list every module
its own source imports; do not rely on another workspace package having pulled
it in. Equally, do not leave dependencies behind that nothing imports.

---

## 2. The stack

| Layer         | Tech                                                                      | Location                            | Port |
| ------------- | ------------------------------------------------------------------------- | ----------------------------------- | ---- |
| Frontend      | TanStack Start, React 19, Vite, Tailwind 4, shadcn/ui                     | `apps/web`, `packages/ui`           | 3001 |
| API server    | Hono on Cloudflare Workers                                                | `apps/server`                       | 3000 |
| API layer     | oRPC (+ OpenAPI reference at `/api-reference`), Zod                       | `packages/api`                      | -    |
| Auth          | Better Auth (email + password)                                            | `packages/auth`                     | -    |
| Database      | PostgreSQL via Cloudflare Hyperdrive, Drizzle ORM 1.0 (rc)                | `packages/db`                       | -    |
| Docs site     | Fumadocs on TanStack Start                                                | `apps/docs`                         | 4000 |
| Data fetching | TanStack Query over the oRPC client                                       | `apps/web/src/utils/orpc.ts`        | -    |
| Secrets       | Infisical                                                                 | `infisical init` config at the root | -    |
| Tooling       | pnpm workspaces, Turborepo, Ultracite (Biome), TypeScript 7               | root                                | -    |
| Testing       | Vitest (+ Testing Library and jsdom in web)                               | `apps/web`, `packages/api`          | -    |
| Hosting       | Three Cloudflare Workers: `bmc-web-prd`, `bmc-server-prd`, `bmc-docs-prd` | `apps/*/wrangler.jsonc`             | -    |

Request flow: web route → oRPC client (`/rpc`) → `apps/server` (Hono) →
`packages/api` controller → service → `packages/db`. Better Auth is
mounted at `/api/auth/*` on the server; the web app talks to it through
`apps/web/src/lib/auth-client.ts`.

The server opens one Postgres `Client` **per request** (Workers cannot share
I/O between requests) and closes it after the response; Hyperdrive does the
real pooling. Never hoist a database client or Better Auth instance to module
scope in `apps/server`.

The client has `pipeline` on: queries started together (`Promise.all`) go out
in one round trip and run in the order they were sent. Because every query in
a request shares that one connection:

- Never start a `db.transaction` alongside other queries on `db`; they would
  run inside it.
- In a `Promise.all`, a helper (`async (db) => await db...`) sends its query
  as soon as it is called, but a bare builder (`tx.update(...)`) only when
  `Promise.all` awaits it, so every builder goes out after every helper,
  whatever its place in the array. When order matters (a lock, then what it
  guards), make sure that still holds. Finish async work such as hashing
  before the `Promise.all`, or the query behind it is sent late.

---

## 3. Commands

Run everything from the repo root.

| Command                                    | Does                                                         |
| ------------------------------------------ | ------------------------------------------------------------ |
| `pnpm dev`                                 | web, server and docs together                                |
| `pnpm dev:web` / `dev:server` / `dev:docs` | one app                                                      |
| `pnpm build`                               | build everything                                             |
| `pnpm test`                                | all tests                                                    |
| `pnpm check-types`                         | regenerate Worker types, then typecheck every package        |
| `pnpm check` / `pnpm fix`                  | lint + format (Ultracite / Biome)                            |
| `pnpm db:generate`                         | generate a migration from the schema                         |
| `pnpm db:migrate`                          | apply migrations to the **shared** dev database              |
| `pnpm db:studio`                           | Drizzle Studio against the dev database                      |
| `pnpm cf-typegen`                          | regenerate `worker-configuration.d.ts` from `wrangler.jsonc` |

One test file: `pnpm -F web exec vitest run tests/routes/login.test.tsx`
(or `-F @bmc/api`).

**Secrets come from Infisical.** Each package wraps its own commands that need
secrets in `infisical run --env=dev --path=<its folder>`: `dev` in
`apps/web` and `apps/server`, and every `db:*` script in `packages/db`.
Root scripts stay plain Turbo calls. Infisical's folders mirror the repo
(`/apps/web`, `/apps/server`, `/packages/db`). `build`, `test` and
`check-types` are not wrapped: they need no secrets, and CI supplies its own
environment. Production secrets reach the server Worker through Infisical's
Cloudflare secret sync; nothing in the repo pushes them.

**Deploys come from `main`, never by hand.** Branch flow is `feat/*` → PR into
`main`; CI deploys `main`. The web, server and docs Workers deploy
independently with no ordering between them, so every change must work
against the version of the other Worker already running: for API and schema
changes, expand now and contract in a later PR.

---

## 4. Workflows

### Adding or changing an API procedure

`packages/api` is layered **controller → service**:

- `src/controllers/<module>.controller.ts` - the module's procedures: the
  middleware each uses, its Zod input, and a thin handler that calls services
  and shapes the response. No business logic.
- `src/services/<module>.service.ts` - business logic; the **only** layer that
  imports `@bmc/db` or queries through `context.db`. A service queries its own
  table (and its join tables); when it needs another table's data it calls
  that table's service (`listTeams` from `team.service`) rather than
  querying it. Ultracite forbids import cycles, so keep these calls one-way.
- `src/connectors/<connector>/` - everything only that connector does:
  `client.ts` (the outside API), `service.ts` (linking and jobs; a service like
  any other) and, if it keeps settings, `connection.ts` (its typed link).
  Google Meet and Microsoft Teams share `video/`. Token refresh, access errors
  and what the calendars have in common live in `shared/`; the `event_connection`
  and `job` tables stay with their services in `src/services`.
  `src/connectors/registry.ts` maps each kind to its service.
- Request and response types (`TeamView`, `Booking`) live in
  `packages/models/src/<module>.ts`, not in the service.

Mount each module's controller in `src/router.ts` (`appRouter`). Pick a
procedure from `src/index.ts` (`publicProcedure`, `protectedProcedure`,
`eventProcedure`, `organiserProcedure`); never check the session or
membership by hand in a controller.

Then call it from the web app through the oRPC TanStack Query utils, never
with a raw `fetch`:

```ts
import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

const { data } = useQuery(orpc.things.get.queryOptions({ input: { id } }));
```

`pnpm check-types` fails at every web call site the change broke; fix those.

### Adding or changing a database table

0. Check `origin/main` for a table with the same name or purpose (rule 9), and
   compare `packages/db/src/migrations` with `origin/main`'s: if `main` has
   migrations your branch lacks, stop (rule 8).
1. Edit or add a file in `packages/db/src/schema/` (Postgres, `pg-core`), one
   per table, using `primaryId` and `timestamps` from `src/lib/columns.ts`.
   Declare its select/insert types in the same file. Relations all live in
   the one `defineRelations` call in `src/relations.ts` (there is no schema
   index): add the table to its `schema` object and its relations, both
   directions, there.
   Enum values are `as const` objects in `packages/models/src/<table>.ts`
   (`MemberStatus.Active`, plus a type of the same name), passed to `pgEnum`
   and `z.enum`. No TypeScript `enum`.
2. `pnpm db:generate` - writes the SQL migration to `packages/db/src/migrations`.
3. **Ask the human before `pnpm db:migrate`**: it changes the shared dev
   database for everyone (rule 13). Never use `pnpm db:push` against it.
4. The migration directory ships in the same commit as the code that needs it.
   On `main`, the `migrate` GitHub workflow applies it to production; never
   run migrations against `prd` by hand.

**Database roles.** The Neon project `block-my-cal` has a `prd` and a `dev`
branch, each with a `bmc` database and three roles named
`bmc_<env>_<purpose>`:

| Role                 | Can                                        | Used by                                |
| -------------------- | ------------------------------------------ | -------------------------------------- |
| `bmc_<env>_owner`    | Admin (`neon_superuser`)                   | Humans, for break-glass admin only     |
| `bmc_<env>_migrator` | Owns `bmc`; DDL in `public`; not an admin  | drizzle-kit (Infisical `/packages/db`) |
| `bmc_<env>_app`      | `SELECT/INSERT/UPDATE/DELETE` only, no DDL | The server, through Hyperdrive         |

Tables must be created by the migrator: default privileges grant the app
role access only to tables the migrator owns. Migrations use the direct
(non `-pooler`) connection string.

`schema/auth.ts` holds Better Auth's tables. Change it only to match what
Better Auth's CLI generates for a plugin you are adding; don't reshape it.

### Adding an environment variable

- **Server** (`apps/server`): add the name to `secrets.required` in
  `apps/server/wrangler.jsonc`, run `pnpm cf-typegen`, and read it from
  `env` (`cloudflare:workers`). Pass config into packages as arguments (see
  `createAuth`); packages never read the environment themselves.
- **Web** (`apps/web`): it must be prefixed `VITE_`, is baked in at build
  time, and is public. Declare it in `apps/web/src/env.ts` and import `ENV`
  from there.
- **Database tooling** (`packages/db`): read from `process.env` in
  `drizzle.config.ts`.

Then tell the human to add the value to the matching Infisical folder in both
`dev` and `prd`. You never add values yourself.

### Naming external services

The product is **notcal**, but resources in outside services are named
`bmc-<purpose>-<env>`, where `<env>` is `dev` or `prd`:

| Resource                                        | Name              |
| ----------------------------------------------- | ----------------- |
| Cloudflare Worker                               | `bmc-<app>-<env>` |
| Google OAuth client                             | `bmc-oauth-<env>` |
| Microsoft Entra app registration, client secret | `bmc-oauth-<env>` |
| Resend API key                                  | `bmc-email-<env>` |

- Create one per environment; never share a client or key between `dev` and
  `prd`.
- Existing exceptions, not to be renamed: Postgres roles
  (`bmc_<env>_<purpose>`, see "Database roles") and the Neon, Infisical and
  Google Cloud projects (`block-my-cal`).

### Adding a shared UI component

```bash
pnpm dlx shadcn@latest add <component> -c packages/ui
```

Import as `@bmc/ui/components/<component>`. App-specific blocks that will
never be reused belong in `apps/web/src/components` instead.

---

## 5. Code standards

Ultracite (Biome) auto-fixes formatting and most lint issues: run `pnpm fix`
before finishing. What follows is what tooling cannot check.

### TypeScript

- **Arrow functions only.** No `function` declarations.
- **Early returns, fail fast.** Check the negative case first and return or
  throw early; never wrap the happy path in an `if`. When control flow
  branches on more than one condition, use explicit `if` branches with early
  returns, not chained ternaries or `??`/`||` cascades. (`?.`/`??` on a
  single value is fine.)
- Explicit types on parameters and return values where they aid clarity;
  `unknown` over `any`, always. Use type narrowing, not assertions.
- `const` by default; `for...of` over `.forEach`.
- Never write an enum value as a bare string in source (`"active"`); use its
  constant from `@bmc/models` (`MemberStatus.Active`). Tests may use literals,
  since they check the values that cross the wire.
- Read with drizzle's relational query API (`db.query.<table>.findFirst` /
  `findMany`, with `columns`, `with`, `where`, `orderBy`), not
  `db.select()`. The exception is aggregates (counts, sums): the relational
  API has no `GROUP BY`, so use `db.select()` with `groupBy` and aggregate in
  SQL, never by loading rows and tallying in JS. Writes use `insert` /
  `update` / `delete`. A second exception is a write guarded by a check
  (`insert ... select ... where exists`), which saves the round trip a read
  first would cost: `db.query` cannot be nested in a write, so the guard is a
  `db.select()` subquery. Prefer `onConflictDoNothing` / `onConflictDoUpdate`
  wherever a unique key can do the check instead.
- Separate a function's sections with a blank line: setup, each guard
  (`if ... throw/return`), the main work, and the final `return`.
- **No barrel files.** Import from the specific module. `packages/api/src/router.ts`
  defines `appRouter`; it is not a barrel.
- No `console.log` or `debugger` in committed code. Server logging is Hono's
  `logger()` plus `console.error` in the oRPC error interceptors.
- Throw `Error` objects with useful messages, never strings.
- Comments only when the _why_ is non-obvious. Follow the surrounding code's
  idiom and naming.

### React

- Function components. Hooks at the top level, never conditionally.
- Complete hook dependency arrays.
- Stable `key` props: IDs, not array indices.
- Never define a component inside another component.
- `ref` as a prop (React 19), not `forwardRef`.
- Semantic HTML and real ARIA: labelled inputs, alt text, proper heading order,
  keyboard handlers alongside mouse handlers.
- `rel="noopener"` on `target="_blank"`. Avoid `dangerouslySetInnerHTML`.

### Styling

- **Tailwind's own utilities only.** No arbitrary values (`text-[13px]`,
  `w-[calc(100%-1.5rem)]`, `shadow-[0_24px_60px_...]`, `grid-cols-[11rem_1fr]`),
  no inline `style`, and no hand-written CSS classes. Use the nearest step on
  Tailwind's scale (`text-sm`, `tracking-tight`, `shadow-xl`, `grid-cols-12`
  with `col-span-*`). Theme tokens defined in `packages/ui`'s `globals.css`
  (`bg-team-1`, `border-grid-line`) count as Tailwind utilities.
- If the scale genuinely cannot express a value, add a token to the `@theme`
  block in `packages/ui/src/styles/globals.css` and use its utility; never an
  arbitrary value.
- Components generated by the shadcn CLI in `packages/ui` are exempt: leave
  their classes as the CLI wrote them.

### Copy and formatting

- British spelling in UI copy and docs (organise, colour, cancelled).
- Dates in the UI are `DD/MM/YYYY`; times are 24-hour.

### Tests

- **Write the failing test first, and run it.** A test you never saw fail is
  a test you have no reason to trust. Show the failure before implementing.
- **Never edit a test to make an implementation pass.** If a test is
  genuinely wrong, say so and fix it as a change of its own.
- Assertions inside `it()`/`test()` blocks; `async`/`await`, no done
  callbacks. No `.only` or `.skip` in committed code.
- Import test functions explicitly (`import { describe, expect, it } from
  "vitest"`); Vitest globals are not enabled.
- **Web:** tests live in `apps/web/tests/`, mirroring `src/`: a test for
  `src/routes/login.tsx` goes at `tests/routes/login.test.tsx`. Import the
  subject via `@/`, not a relative path. jsdom environment.
  - **No `@testing-library/jest-dom`.** `getByRole` already throws when
    nothing matches, so the query is the assertion.
  - Query by **role and accessible name**, not by class or test id. If a
    component is hard to query accessibly, that is usually an accessibility
    bug in the component.
  - Never assert on a fixed delay; use `findBy*` or `waitFor`.
  - `apps/web/vitest.config.ts` is deliberately separate from
    `vite.config.ts`: tests must not load the TanStack Start or Cloudflare
    plugins.
- **API:** tests live in `packages/api/tests/`, mirroring `src/`. Services are
  where the logic is, so that is where most tests go.

---

## 6. Where things live

| You want to...                       | Go to                                                      |
| ------------------------------------ | ---------------------------------------------------------- |
| Add or change an API procedure       | `packages/api/src/controllers/`, `services/`, `router.ts`  |
| Change auth context / procedures     | `packages/api/src/context.ts`, `packages/api/src/index.ts` |
| Configure Better Auth                | `packages/auth/src/index.ts`                               |
| Add or change a connector            | `packages/api/src/connectors/<connector>/`, `registry.ts`  |
| Change the DB schema                 | `packages/db/src/schema/`                                  |
| Change CORS or server middleware     | `apps/server/src/index.ts`                                 |
| Change a Worker's bindings or routes | `apps/<app>/wrangler.jsonc`, then `pnpm cf-typegen`        |
| Add a web route                      | `apps/web/src/routes/` (folder-based, rule 14)             |
| Add a shared UI primitive            | `packages/ui` via the shadcn CLI                           |
| Change design tokens                 | `packages/ui/src/styles/globals.css`                       |
| Add an env var or secret             | see "Adding an environment variable"                       |
| Bump a dependency version            | the `catalog:` in `pnpm-workspace.yaml`                    |
| Write docs pages                     | `apps/docs/content/docs/` (see `apps/docs/AGENTS.md`)      |
| Shared TypeScript config             | `packages/config/tsconfig.base.json`                       |

Generated files - never edit by hand: `apps/*/src/routeTree.gen.ts`,
`apps/server/worker-configuration.d.ts`, `packages/db/src/migrations/`.

---

## 7. Before you finish

- The branch is named for this story and was current with `origin/main` when
  work began (rule 8); `git fetch` again and say if `main` has moved since.
- Non-trivial work had a plan agreed in chat before coding (rule 7).
- Tests were written first and seen failing before the implementation.
- `pnpm check-types` and `pnpm test` pass.
- `pnpm fix` has been run and `pnpm check` reports nothing new.
- If you touched a `wrangler.jsonc`: `pnpm cf-typegen` was run.
- If you touched the schema: `pnpm db:generate` was run and the migration is
  in the tree. The hand-off says whether the shared dev database has the
  migration and, if not, which existing flows fail until it is applied
  (rule 13).
- If you need a new dependency or secret: the hand-off tells the human exactly
  what to install or add to Infisical.
- Any screen you touched uses shadcn components and folder-based routes.
- Nothing was committed, pushed or deployed.
