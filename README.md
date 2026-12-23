# bmc

TanStack Start + Hono + oRPC + Better Auth + Drizzle (PostgreSQL), deployed to Cloudflare Workers. Turborepo + pnpm workspaces.

```
apps/
  web/      TanStack Start frontend (Worker, port 3001)
  server/   Hono + oRPC API (Worker, port 3000)
  docs/     Fumadocs site (Worker, port 4000)
packages/
  api/      oRPC routers and procedures
  auth/     Better Auth factory
  db/       Drizzle schema, migrations, client factory
  ui/       shared shadcn/ui primitives
  config/   shared tsconfig
```

## Setup

1. `pnpm install`
2. Secrets come from [Infisical](https://infisical.com), never `.env` files. Once per machine: install the Infisical CLI, `infisical login`, then `infisical init` at the repo root (writes the project config, which is committed).
3. `pnpm -F server exec cf auth login` (needed only to deploy from your machine).

### Secrets in Infisical

Folders mirror the repo. Each package script loads only its own folder.

| Folder         | `dev`                                                                                                                                                                                         | `prod`                                                 |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `/apps/server` | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (`http://localhost:3000`), `CORS_ORIGIN` (`http://localhost:3001`), `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` (the dev Postgres URL) | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CORS_ORIGIN` |
| `/apps/web`    | `VITE_SERVER_URL` (`http://localhost:3000`)                                                                                                                                                   | `VITE_SERVER_URL`                                      |
| `/packages/db` | `DATABASE_URL` (the dev Postgres URL)                                                                                                                                                         | -                                                      |

The server's Worker config declares these keys with `bindings.secret()`, so `cf dev` reads them from the environment Infisical injects.

## Commands

| Command                                    | Does                                                  |
| ------------------------------------------ | ----------------------------------------------------- |
| `pnpm dev`                                 | web, server and docs together                         |
| `pnpm dev:web` / `dev:server` / `dev:docs` | one app                                               |
| `pnpm build`                               | build everything                                      |
| `pnpm test`                                | Vitest across the workspace                           |
| `pnpm check-types`                         | regenerate Worker types, then typecheck every package |
| `pnpm check` / `pnpm fix`                  | Ultracite (Biome) lint + format                       |
| `pnpm db:generate`                         | generate a migration from the schema                  |
| `pnpm db:migrate`                          | apply migrations to the dev database                  |
| `pnpm db:push` / `pnpm db:studio`          | push schema without a migration / open Drizzle Studio |
| `pnpm cf-typegen`                          | regenerate Worker types from `cloudflare.config.ts`   |
| `pnpm deploy`                              | deploy all three Workers                              |

Emails, calendar events, video links and sheet updates are queued and run right after the request that queued them. A cron retries failures every 15 minutes. It does not run in dev; trigger it with `curl http://localhost:3000/cdn-cgi/local/scheduled`.

Run one test file: `pnpm -F web exec vitest run tests/path/to.test.tsx`.

## Deployment

Each app is configured by `apps/*/cloudflare.config.ts` and run with Cloudflare's `cf` CLI; there is no IaC layer.

- **server**: `cf deploy` bundles `src/index.ts` with Wrangler, whose own settings are in `wrangler.config.ts`. Postgres is reached through the Hyperdrive binding `HYPERDRIVE`; create the Hyperdrive config once with `cf hyperdrive create` and put its ID in `cloudflare.config.ts`. Production secrets reach the Worker through Infisical's Cloudflare Workers secret sync.
- **web**: `cf deploy` builds with the Cloudflare Vite plugin, then deploys. The `VITE_*` values are baked in at build time: Workers Builds supplies them as build variables, and a deploy from your machine needs `infisical run --env=prod --path=/apps/web -- pnpm run deploy` in `apps/web`.
- **docs**: `cf deploy`.

## UI

Shared shadcn/ui primitives live in `packages/ui`. Add more from the repo root:

```bash
pnpm dlx shadcn@latest add <component> -c packages/ui
```

Import as `@bmc/ui/components/<component>`.
