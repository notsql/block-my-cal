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
3. `wrangler login` (needed for deploys and for `wrangler dev` to use the Hyperdrive config).

### Secrets in Infisical

Folders mirror the repo. Each package script loads only its own folder.

| Folder         | `dev`                                                                                                                                                                                         | `prod`                                                 |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `/apps/server` | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (`http://localhost:3000`), `CORS_ORIGIN` (`http://localhost:3001`), `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` (the dev Postgres URL) | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CORS_ORIGIN` |
| `/apps/web`    | `VITE_SERVER_URL` (`http://localhost:3000`)                                                                                                                                                   | `VITE_SERVER_URL`                                      |
| `/packages/db` | `DATABASE_URL` (the dev Postgres URL)                                                                                                                                                         | -                                                      |

The server's Worker config lists these keys under `secrets.required`, so `wrangler dev` reads them from the environment Infisical injects and `wrangler deploy` refuses to ship if any are missing on Cloudflare.

## Commands

| Command                                    | Does                                                         |
| ------------------------------------------ | ------------------------------------------------------------ |
| `pnpm dev`                                 | web, server and docs together                                |
| `pnpm dev:web` / `dev:server` / `dev:docs` | one app                                                      |
| `pnpm build`                               | build everything                                             |
| `pnpm test`                                | Vitest across the workspace                                  |
| `pnpm check-types`                         | regenerate Worker types, then typecheck every package        |
| `pnpm check` / `pnpm fix`                  | Ultracite (Biome) lint + format                              |
| `pnpm db:generate`                         | generate a migration from the schema                         |
| `pnpm db:migrate`                          | apply migrations to the dev database                         |
| `pnpm db:push` / `pnpm db:studio`          | push schema without a migration / open Drizzle Studio        |
| `pnpm cf-typegen`                          | regenerate `worker-configuration.d.ts` from `wrangler.jsonc` |
| `pnpm deploy`                              | deploy all three Workers                                     |

Run one test file: `pnpm -F web exec vitest run tests/path/to.test.tsx`.

## Deployment

Each app is a plain Wrangler project (`apps/*/wrangler.jsonc`); there is no IaC layer.

- **server**: `wrangler deploy` bundles `src/index.ts`. Postgres is reached through the Hyperdrive binding `HYPERDRIVE`; create the Hyperdrive config once with `wrangler hyperdrive create` and put its ID in `wrangler.jsonc`. Production secrets reach the Worker through Infisical's Cloudflare Workers secret sync.
- **web**: `vite build` (with the Cloudflare Vite plugin) then `wrangler deploy`. `VITE_SERVER_URL` is baked in at build time, so the `deploy` script loads Infisical's `prod` folder first.
- **docs**: `vite build && wrangler deploy`.

## UI

Shared shadcn/ui primitives live in `packages/ui`. Add more from the repo root:

```bash
pnpm dlx shadcn@latest add <component> -c packages/ui
```

Import as `@bmc/ui/components/<component>`.
