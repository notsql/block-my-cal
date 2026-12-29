import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { eventConnection } from "@bmc/db/schema/event-connection";
import { connectors } from "@bmc/models/connector";
import { beforeEach, describe, expect, it } from "vitest";

import {
  findSheetsConnection,
  setSheetsSettings,
} from "../../src/connectors/google-sheets/connection";
import {
  enqueueCalendarSync,
  findConnectionRow,
  linkConnection,
  listConnections,
  setAccountBroken,
  setConnectionBroken,
  unlinkConnection,
} from "../../src/services/connection.service";
import type { TestUser } from "../helpers/db";
import {
  createTestDb,
  createUser,
  idTokenWith,
  insertAccount,
  insertEvent,
  insertMember,
} from "../helpers/db";

const CALENDAR = "https://www.googleapis.com/auth/calendar.events";
const SHEETS = "https://www.googleapis.com/auth/drive.file";
const BROKEN_AT = new Date("2027-01-10T00:00:00Z");
const GOOGLE_API_SCOPE = /^https:\/\/www\.googleapis\.com\//u;

describe("connector registry", () => {
  it("gives every connector a title and the scope it needs", () => {
    for (const definition of Object.values(connectors)) {
      expect(definition.title).not.toBe("");
      expect(definition.scope).not.toBe("");
    }
  });

  it("asks Google connectors for a Google API scope", () => {
    const google = Object.values(connectors).filter(
      ({ provider }) => provider === "google"
    );

    for (const definition of google) {
      expect(definition.scope).toMatch(GOOGLE_API_SCOPE);
    }
  });

  it("accepts a sheet still to be created", () => {
    expect(
      connectors["google-sheets"].settings.parse({
        spreadsheetId: null,
        tabId: null,
      })
    ).toEqual({ spreadsheetId: null, tabId: null, responsesTabId: null });
  });

  it("reads a workbook linked before there was a Responses tab", () => {
    const stored = { workbookId: "book-1", worksheetId: "{5}", webUrl: null };

    expect(connectors["microsoft-excel"].settings.parse(stored)).toEqual({
      ...stored,
      responsesWorksheetId: null,
    });
  });
});

describe("connection service", () => {
  let db: Database;
  let alice: TestUser;
  let bob: TestUser;
  let eventId: string;

  const googleAccount = async (user: TestUser, scope: string) =>
    await insertAccount(db, {
      providerId: "google",
      scope: `openid,email,profile,${scope}`,
      user,
      idToken: idTokenWith({ email: `${user.name}.work@gmail.com` }),
    });

  // An event both organise: only an active organiser's login connects anything.
  const organisedEvent = async (): Promise<string> => {
    const { id } = await insertEvent(db);
    for (const user of [alice, bob]) {
      // biome-ignore lint/performance/noAwaitInLoops: one connection, two rows.
      await insertMember(db, {
        eventId: id,
        user,
        role: "organiser",
        status: "active",
      });
    }

    return id;
  };

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
    bob = await createUser(db, "bob");
    eventId = await organisedEvent();
  });

  describe("linkConnection", () => {
    it("links the caller's Google account that has the connector's scope", async () => {
      const google = await googleAccount(alice, CALENDAR);

      await linkConnection(db, {
        eventId,
        kind: "google-calendar",
        userId: alice.id,
        settings: {},
      });

      expect(
        await findConnectionRow(db, eventId, "google-calendar")
      ).toMatchObject({
        accountId: google.id,
        brokenAt: null,
      });
    });

    it("refuses when the caller's Google account lacks the scope", async () => {
      await googleAccount(alice, SHEETS);

      await expect(
        linkConnection(db, {
          eventId,
          kind: "google-calendar",
          userId: alice.id,
          settings: {},
        })
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: "[connection] Connect Google Calendar first",
      });
    });

    it("never uses another person's Google account", async () => {
      await googleAccount(bob, CALENDAR);

      await expect(
        linkConnection(db, {
          eventId,
          kind: "google-calendar",
          userId: alice.id,
          settings: {},
        })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("throws NOT_FOUND for an unknown event", async () => {
      await googleAccount(alice, CALENDAR);

      await expect(
        linkConnection(db, {
          eventId: newId("evt"),
          kind: "google-calendar",
          userId: alice.id,
          settings: {},
        })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("replaces the event's link of that kind, clearing a refusal", async () => {
      await googleAccount(alice, SHEETS);
      const bobs = await googleAccount(bob, SHEETS);
      await linkConnection(db, {
        eventId,
        kind: "google-sheets",
        userId: alice.id,
        settings: { spreadsheetId: "picked-1", tabId: 5, responsesTabId: 6 },
      });
      const first = await findSheetsConnection(db, eventId);
      await setConnectionBroken(db, first?.id ?? "", BROKEN_AT);

      await linkConnection(db, {
        eventId,
        kind: "google-sheets",
        userId: bob.id,
        settings: { spreadsheetId: null, tabId: null, responsesTabId: null },
      });

      expect(await db.$count(eventConnection)).toBe(1);
      expect(await findSheetsConnection(db, eventId)).toMatchObject({
        accountId: bobs.id,
        brokenAt: null,
        settings: { spreadsheetId: null, tabId: null, responsesTabId: null },
      });
    });
  });

  it("lists an event's connections with the Google address each runs through", async () => {
    await googleAccount(alice, `${CALENDAR},${SHEETS}`);
    await linkConnection(db, {
      eventId,
      kind: "google-sheets",
      userId: alice.id,
      settings: {
        spreadsheetId: "picked-1",
        tabId: null,
        responsesTabId: null,
      },
    });
    await linkConnection(db, {
      eventId,
      kind: "google-calendar",
      userId: alice.id,
      settings: {},
    });
    const otherId = await organisedEvent();
    await linkConnection(db, {
      eventId: otherId,
      kind: "google-calendar",
      userId: alice.id,
      settings: {},
    });

    expect(await listConnections(db, eventId)).toEqual([
      {
        accountEmail: "alice.work@gmail.com",
        brokenAt: null,
        kind: "google-calendar",
        settings: {},
      },
      {
        accountEmail: "alice.work@gmail.com",
        brokenAt: null,
        kind: "google-sheets",
        settings: {
          spreadsheetId: "picked-1",
          tabId: null,
          responsesTabId: null,
        },
      },
    ]);
  });

  it("unlinks one kind and leaves the other", async () => {
    await googleAccount(alice, `${CALENDAR},${SHEETS}`);
    await linkConnection(db, {
      eventId,
      kind: "google-calendar",
      userId: alice.id,
      settings: {},
    });
    await linkConnection(db, {
      eventId,
      kind: "google-sheets",
      userId: alice.id,
      settings: { spreadsheetId: null, tabId: null, responsesTabId: null },
    });

    await unlinkConnection(db, eventId, "google-calendar");

    expect(
      await findConnectionRow(db, eventId, "google-calendar")
    ).toBeUndefined();
    expect(await findSheetsConnection(db, eventId)).toBeDefined();
  });

  it("marks every calendar link on a refused account, and clears them all again", async () => {
    await googleAccount(alice, `${CALENDAR},${SHEETS}`);
    const otherId = await organisedEvent();
    for (const id of [eventId, otherId]) {
      // biome-ignore lint/performance/noAwaitInLoops: two links, set up in order.
      await linkConnection(db, {
        eventId: id,
        kind: "google-calendar",
        userId: alice.id,
        settings: {},
      });
    }
    await linkConnection(db, {
      eventId,
      kind: "google-sheets",
      userId: alice.id,
      settings: { spreadsheetId: null, tabId: null, responsesTabId: null },
    });
    const accountId = (await findConnectionRow(db, eventId, "google-calendar"))
      ?.accountId;

    await setAccountBroken(db, "google-calendar", accountId ?? "", BROKEN_AT);

    expect(
      (await findConnectionRow(db, eventId, "google-calendar"))?.brokenAt
    ).toEqual(BROKEN_AT);
    expect(
      (await findConnectionRow(db, otherId, "google-calendar"))?.brokenAt
    ).toEqual(BROKEN_AT);
    expect((await findSheetsConnection(db, eventId))?.brokenAt).toBeNull();

    await setAccountBroken(db, "google-calendar", accountId ?? "", null);

    expect(
      (await findConnectionRow(db, otherId, "google-calendar"))?.brokenAt
    ).toBeNull();
  });

  it("keeps where the sheet was written", async () => {
    await googleAccount(alice, SHEETS);
    await linkConnection(db, {
      eventId,
      kind: "google-sheets",
      userId: alice.id,
      settings: { spreadsheetId: null, tabId: null, responsesTabId: null },
    });
    const linked = await findSheetsConnection(db, eventId);

    await setSheetsSettings(db, linked?.id ?? "", {
      spreadsheetId: "created-1",
      tabId: 0,
      responsesTabId: 7,
    });

    expect((await findSheetsConnection(db, eventId))?.settings).toEqual({
      spreadsheetId: "created-1",
      tabId: 0,
      responsesTabId: 7,
    });
  });

  it("queues one calendar job per meeting only while a calendar is linked", async () => {
    const [first, second] = [newId("mtg"), newId("mtg")];
    const queued = async () =>
      await db.query.job.findMany({
        where: { kind: "calendar.upsert" },
        columns: { id: true, payload: true },
      });

    await enqueueCalendarSync(db, eventId, [first, second]);

    expect(await queued()).toEqual([]);

    await googleAccount(alice, CALENDAR);
    await linkConnection(db, {
      eventId,
      kind: "google-calendar",
      userId: alice.id,
      settings: {},
    });
    await enqueueCalendarSync(db, eventId, [first, second, first]);

    const jobs = await queued();

    expect(jobs.map(({ payload }) => payload)).toEqual([
      { eventId, meetingId: first },
      { eventId, meetingId: second },
    ]);
    expect(jobs.every(({ id }) => id.startsWith("job_"))).toBe(true);
  });
});
