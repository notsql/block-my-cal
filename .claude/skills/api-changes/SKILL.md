---
name: api-changes
description: How packages/api and apps/server are built - controllers, services, connectors, procedures, database connection and pipelining. Read before adding or changing a procedure, service, connector or server route.
---

# API changes

## Layers

- `packages/api/src/controllers/<module>.controller.ts`: the module's procedures. Each has its middleware, its Zod input and a thin handler that calls services and shapes the response. No business logic.
- `packages/api/src/services/<module>.service.ts`: business logic, and the only layer that imports `@bmc/db` or queries through `context.db`. A service queries its own table and its join tables. For another table's data, call that table's service (`listTeams` from `team.service`). Keep these calls one-way: Ultracite forbids import cycles.
- `packages/api/src/connectors/<connector>/`: everything only that connector does. `client.ts` is the outside API, `service.ts` is linking and jobs, `connection.ts` is its typed link if it keeps settings. Google Meet and Microsoft Teams share `video/`. Token refresh, access errors and shared calendar code live in `shared/`. `registry.ts` maps each kind to its service. The `event_connection` and `job` tables stay with their services in `src/services`.
- `packages/models/src/<module>.ts`: request and response types (`TeamView`, `Booking`), not the service file.

## Adding a procedure

1. Pick the base procedure from `src/index.ts`: `publicProcedure`, `protectedProcedure`, `eventProcedure` or `organiserProcedure`. Never check the session or membership by hand in a controller.
2. Mount a new module's controller in `src/router.ts` (`appRouter`).
3. Throw client-visible errors with `moduleError("event", "NOT_FOUND", "...")` from `src/lib/errors.ts`.
4. Call it from the web app through the oRPC TanStack Query utils, never with a raw `fetch`:

   ```ts
   const { data } = useQuery(orpc.things.get.queryOptions({ input: { id } }));
   ```

5. Run `pnpm check-types`. It fails at every web call site the change broke; fix those.

## Database connection

The server opens one Postgres `Client` per request and closes it after the response, because Workers cannot share I/O between requests. Hyperdrive does the pooling. Never hoist a database client or Better Auth instance to module scope in `apps/server`.

The client has `pipeline` on, so queries started together with `Promise.all` go out in one round trip, in the order they were sent. Every query in a request shares that one connection, so:

- Never start a `db.transaction` alongside other queries on `db`. They would run inside it.
- In a `Promise.all`, a helper (`async (db) => await db...`) sends its query as soon as it is called. A bare builder (`tx.update(...)`) sends only when `Promise.all` awaits it, so every builder goes out after every helper, whatever its place in the array. When order matters (a lock, then what it guards), check that it still holds.
- Finish async work such as hashing before the `Promise.all`, or the query behind it is sent late.

## Tests

Tests live in `packages/api/tests/`, mirroring `src/`. Most belong on services. `tests/helpers/db.ts` gives a migrated in-memory PGlite database.
