---
name: env-vars
description: How to add an environment variable or secret, change cloudflare.config.ts, or name a resource in an outside service (Cloudflare, Google, Microsoft Entra, Resend, Infisical). Read before any of these.
---

# Environment variables and outside services

Secrets come from Infisical. Never create `.env`, `.dev.vars` or `.env.example` files. Infisical's folders mirror the repo (`/apps/web`, `/apps/server`, `/packages/db`), and each package wraps the commands that need secrets in `infisical run --env=dev --path=<its folder>`. `build`, `test` and `check-types` need no secrets.

## Adding a variable

- **Server**: add `NAME: bindings.secret()` to `env` in `apps/server/cloudflare.config.ts`, run `pnpm cf-typegen`, and read it from `env` (`cloudflare:workers`). Pass config into packages as arguments (see `createAuth`); packages never read the environment themselves.
- **Web**: prefix it with `VITE_`, declare it in `apps/web/src/env.ts` and import `ENV` from there. It is baked in at build time and is public.
- **Database tooling**: read it from `process.env` in `packages/db/drizzle.config.ts`.

Then tell the human which Infisical folder needs the value, in both `dev` and `prd`. Never add values yourself. Production secrets reach the server Worker through Infisical's Cloudflare secret sync.

After any `cloudflare.config.ts` change, run `pnpm cf-typegen`.

## Naming outside resources

Name them `bmc-<purpose>-<env>`, where `<env>` is `dev` or `prd`. Create one per environment and never share a client or key between them.

| Resource                                        | Name              |
| ----------------------------------------------- | ----------------- |
| Cloudflare Worker                               | `bmc-<app>-<env>` |
| Google OAuth client                             | `bmc-oauth-<env>` |
| Microsoft Entra app registration, client secret | `bmc-oauth-<env>` |
| Resend API key                                  | `bmc-email-<env>` |

Leave the existing exceptions alone: Postgres roles (`bmc_<env>_<purpose>`) and the Neon, Infisical and Google Cloud projects (`block-my-cal`).
