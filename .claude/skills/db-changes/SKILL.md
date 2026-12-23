---
name: db-changes
description: How to add or change a database table, column, enum, relation or migration in packages/db, and how the Neon roles work. Read before editing packages/db/src/schema or running any db command.
---

# Database changes

1. Compare `packages/db/src/migrations` with `origin/main`'s. If `main` has migrations this branch lacks, stop and ask the human to merge first. Also check `origin/main` for a table with the same name or purpose.
2. Edit or add a file in `packages/db/src/schema/`, one per table.
   - Use `primaryId`, `foreignId` and `timestamps` from `src/lib/columns.ts`. A new table needs its ID prefix in `src/lib/id.ts`.
   - Declare its select and insert types in the same file.
   - Add the table and its relations, in both directions, to the one `defineRelations` call in `src/relations.ts`. There is no schema index.
   - Enum values are `as const` objects in `packages/models/src/<table>.ts`, with a type of the same name, passed to `pgEnum` and `z.enum`.
3. Run `pnpm db:generate`. It writes the SQL to `packages/db/src/migrations`; never edit those files by hand.
4. Ask the human before `pnpm db:migrate`. The dev database is shared, so it changes for everyone. `pnpm db:push` is blocked.
5. The migration ships in the same commit as the code that needs it. On `main`, the `migrate` GitHub workflow applies it to production; never run migrations against `prd` by hand.
6. Keep migrations expand-only while running code still needs the old shape. Contract in a later PR.

## Hand-off

Code that writes to a new table fails for everyone on the branch until the shared dev database has the migration. Say whether it has been applied. If not, name every existing flow that breaks until it is, sign-up and sign-in above all.

## Better Auth tables

`schema/auth.ts` holds Better Auth's tables. Change it only to match what Better Auth's CLI generates for a plugin being added.

## Roles

The Neon project `block-my-cal` has a `prd` and a `dev` branch. Each has a `bmc` database and three roles:

| Role                 | Can                                        | Used by                                |
| -------------------- | ------------------------------------------ | -------------------------------------- |
| `bmc_<env>_owner`    | Admin (`neon_superuser`)                   | Humans, for break-glass admin only     |
| `bmc_<env>_migrator` | Owns `bmc`; DDL in `public`; not an admin  | drizzle-kit (Infisical `/packages/db`) |
| `bmc_<env>_app`      | `SELECT/INSERT/UPDATE/DELETE` only, no DDL | The server, through Hyperdrive         |

The migrator must create every table: default privileges give the app role access only to tables the migrator owns. Migrations use the direct (non `-pooler`) connection string.
