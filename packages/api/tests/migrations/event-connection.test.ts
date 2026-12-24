import { cp, mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { relations } from "@bmc/db/relations";
import { event } from "@bmc/db/schema/event";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, describe, expect, it } from "vitest";

import type { TestUser } from "../helpers/db";
import { insertAccount } from "../helpers/db";

const MIGRATIONS_FOLDER = "../db/src/migrations";
const FIRST_NEW = "event_connection";
const TYPEID = /^con_[0-7][0-9a-hjkmnp-tv-z]{25}$/u;

// The migrations as they stood before event_connection, so old-style links can be written.
const migrationsBefore = async (): Promise<string> => {
  const folder = await mkdtemp(join(tmpdir(), "bmc-migrations-"));
  const names = (await readdir(MIGRATIONS_FOLDER)).toSorted();
  const cut = names.findIndex((name) => name.endsWith(FIRST_NEW));

  await Promise.all(
    names.slice(0, cut).map((name) =>
      cp(join(MIGRATIONS_FOLDER, name), join(folder, name), {
        recursive: true,
      })
    )
  );

  return folder;
};

// Written as SQL, since the schema has gained columns these migrations do not know of.
const insertOldUser = async (db: Database): Promise<TestUser> => {
  const alice = {
    id: newId("usr"),
    name: "alice",
    email: "alice@example.com",
  };
  await db.execute(
    sql`insert into "user" (id, name, email) values (${alice.id}, ${alice.name}, ${alice.email})`
  );

  return alice;
};

const insertOldEvent = async (db: Database): Promise<{ id: string }> => {
  const id = newId("evt");
  await db.execute(sql`
    insert into event (id, name, public_slug, slot_minutes, mode, format, access, time_zone, starts_on)
    values (${id}, 'Interviews', ${id}, 30, 'immediate', 'online', 'open', 'Asia/Singapore', '2027-01-11')`);

  return { id };
};

describe("event_connection migrations", () => {
  let pglite: ReturnType<typeof drizzle<typeof relations>>;
  let db: Database;

  beforeEach(async () => {
    pglite = drizzle({ client: new PGlite(), relations });
    await migrate(pglite, { migrationsFolder: await migrationsBefore() });
    db = pglite;
  });

  it("moves each event's calendar and sheet links onto connections, then drops the old columns", async () => {
    const alice = await insertOldUser(db);
    const google = await insertAccount(db, {
      providerId: "google",
      scope: "openid",
      user: alice,
    });
    const brokenAt = new Date("2027-01-10T00:00:00Z");
    const both = await insertOldEvent(db);
    const neither = await insertOldEvent(db);
    const created = await insertOldEvent(db);
    // The columns are gone from the schema, so the old-style links are written as SQL.
    await db.execute(sql`
      update event set
        calendar_account_id = ${google.id},
        calendar_broken_at = ${brokenAt.toISOString()},
        sheet_account_id = ${google.id},
        spreadsheet_id = 'picked-1',
        sheet_tab_id = 5
      where id = ${both.id}`);
    await db.execute(
      sql`update event set sheet_account_id = ${google.id} where id = ${created.id}`
    );

    await migrate(pglite, { migrationsFolder: MIGRATIONS_FOLDER });

    const rows = await db.query.eventConnection.findMany({
      orderBy: { kind: "asc" },
    });
    expect(rows.map(({ id }) => id).every((id) => TYPEID.test(id))).toBe(true);
    expect(
      rows
        .filter(({ eventId }) => eventId === both.id)
        .map(({ accountId, brokenAt: at, kind, settings }) => ({
          accountId,
          brokenAt: at,
          kind,
          settings,
        }))
    ).toEqual([
      {
        accountId: google.id,
        brokenAt,
        kind: "google-calendar",
        settings: {},
      },
      {
        accountId: google.id,
        brokenAt: null,
        kind: "google-sheets",
        settings: { spreadsheetId: "picked-1", tabId: 5 },
      },
    ]);
    expect(rows.some(({ eventId }) => eventId === neither.id)).toBe(false);
    expect(
      rows.find(({ eventId }) => eventId === created.id)?.settings
    ).toEqual({ spreadsheetId: null, tabId: null });
    expect(await db.$count(event)).toBe(3);
    const columns = await pglite.execute<{ column_name: string }>(
      sql`select column_name from information_schema.columns where table_name = 'event'`
    );
    expect(columns.rows.map(({ column_name }) => column_name)).not.toContain(
      "calendar_account_id"
    );
  });
});
