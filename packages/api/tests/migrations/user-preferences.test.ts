import { cp, mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { newId } from "@bmc/db/lib/id";
import { relations } from "@bmc/db/relations";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, describe, expect, it } from "vitest";

const MIGRATIONS_FOLDER = "../db/src/migrations";
const LAST_BEFORE = "20261223001949_microsoft_excel";
const DEFAULTS = {
  date_format: "dmy",
  time_format: "24h",
  week_start: "monday",
};

// The migrations as they stood before users had preferences.
const migrationsBefore = async (): Promise<string> => {
  const folder = await mkdtemp(join(tmpdir(), "bmc-migrations-"));
  const names = await readdir(MIGRATIONS_FOLDER);

  await Promise.all(
    names
      .filter((name) => name <= LAST_BEFORE)
      .map((name) =>
        cp(join(MIGRATIONS_FOLDER, name), join(folder, name), {
          recursive: true,
        })
      )
  );

  return folder;
};

describe("user preference migrations", () => {
  let db: ReturnType<typeof drizzle<typeof relations>>;

  const stored = async () =>
    (
      await db.execute(
        sql`select date_format, time_format, week_start from "user"`
      )
    ).rows;

  beforeEach(async () => {
    db = drizzle({ client: new PGlite(), relations });
    await migrate(db, { migrationsFolder: await migrationsBefore() });
    await db.execute(
      sql`insert into "user" (id, name, email) values (${newId("usr")}, 'Alice', 'alice@example.com')`
    );
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  });

  it("give everybody already there the defaults", async () => {
    expect(await stored()).toEqual([DEFAULTS]);
  });

  it.each(["date_format", "time_format", "week_start"])(
    "make the database refuse no value, or an unknown one, for %s",
    async (column) => {
      const name = sql.identifier(column);
      expect(await stored()).toEqual([DEFAULTS]);

      await expect(
        db.execute(sql`update "user" set ${name} = null`)
      ).rejects.toThrow();
      await expect(
        db.execute(sql`update "user" set ${name} = 'other'`)
      ).rejects.toThrow();
      expect(await stored()).toEqual([DEFAULTS]);
    }
  );
});
