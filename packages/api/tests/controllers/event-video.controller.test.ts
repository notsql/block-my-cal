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

  it("saves an organiser's own link", async () => {
    const alice = await asMember("alice", "organiser");

    await call(appRouter.event.updateVideo, { eventId, ...CUSTOM }, alice);

    expect(await call(appRouter.event.get, { eventId }, alice)).toMatchObject(
      CUSTOM
    );
  });

  it("refuses a host", async () => {
    const bob = await asMember("bob", "host");

    await expect(
      call(appRouter.event.updateVideo, { eventId, ...CUSTOM }, bob)
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
