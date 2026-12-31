import type { Database } from "@bmc/db";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import {
  contextFor,
  createTestDb,
  createUser,
  insertEvent,
  insertMember,
} from "../helpers/db";

const CUSTOM = { video: "custom", videoUrl: "https://zoom.us/j/123" } as const;

describe("event.updateVideo", () => {
  let db: Database;
  let eventId: string;

  const asMember = async (name: string, role: "host" | "organiser") => {
    const user = await createUser(db, name);
    await insertMember(db, { eventId, user, role, status: "active" });

    return { context: contextFor(db, user) };
  };

  beforeEach(async () => {
    db = await createTestDb();
    eventId = (await insertEvent(db)).id;
  });

  it.each(["organiser", "host"] as const)(
    "saves a link given by the %s",
    async (role) => {
      const caller = await asMember("alice", role);

      await call(appRouter.event.updateVideo, { eventId, ...CUSTOM }, caller);

      expect(
        await call(appRouter.event.get, { eventId }, caller)
      ).toMatchObject(CUSTOM);
    }
  );
});
