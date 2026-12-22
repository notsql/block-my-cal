import { cp, mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { relations } from "@bmc/db/relations";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, describe, expect, it } from "vitest";

const MIGRATIONS_FOLDER = "../db/src/migrations";
const FIRST_NEW = "connectors";

// The migrations as they stood before meeting_calendar_event, so meetings can hold their
// Google event on their own column.
const migrationsBefore = async (): Promise<string> => {
  const folder = await mkdtemp(join(tmpdir(), "bmc-migrations-"));
  const names = (await readdir(MIGRATIONS_FOLDER)).toSorted();
  const cut = names.findIndex((name) => name.endsWith(`_${FIRST_NEW}`));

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
const insertOldMeeting = async (
  db: Database,
  calendarEventId: string | null
): Promise<string> => {
  const eventId = newId("evt");
  const meetingId = newId("mtg");
  await db.execute(sql`
    insert into event (id, name, public_slug, slot_minutes, mode, format, access, time_zone, starts_on)
    values (${eventId}, 'Interviews', ${eventId}, 30, 'immediate', 'online', 'open', 'Asia/Singapore', '2027-01-11')`);
  await db.execute(sql`
    insert into meeting (id, event_id, starts_at, ends_at, format, team_set_key, status, calendar_event_id)
    values (${meetingId}, ${eventId}, '2027-01-11T01:00:00Z', '2027-01-11T01:30:00Z', 'online', '', 'sent', ${calendarEventId})`);

  return meetingId;
};

describe("meeting_calendar_event migrations", () => {
  let pglite: ReturnType<typeof drizzle<typeof relations>>;
  let db: Database;

  beforeEach(async () => {
    pglite = drizzle({ client: new PGlite(), relations });
    await migrate(pglite, { migrationsFolder: await migrationsBefore() });
    db = pglite;
  });

  it("moves each meeting's Google event onto meeting_calendar_event", async () => {
    const onGoogle = await insertOldMeeting(db, "abc123");
    await insertOldMeeting(db, null);

    await migrate(pglite, { migrationsFolder: MIGRATIONS_FOLDER });

    const rows = await db.query.meetingCalendarEvent.findMany({
      columns: { meetingId: true, kind: true, eventId: true },
    });
    expect(rows).toEqual([
      { meetingId: onGoogle, kind: "google-calendar", eventId: "abc123" },
    ]);
  });
});
