import type { Database } from "@bmc/db";
import { eventConnection } from "@bmc/db/schema/event-connection";
import { job } from "@bmc/db/schema/job";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDb,
  createUser,
  idTokenWith,
  insertAccount,
  insertEvent,
  insertMember,
} from "../helpers/db";

const CALENDAR = "https://www.googleapis.com/auth/calendar.events";
const SHEETS = "https://www.googleapis.com/auth/drive.file";

describe("connection procedures", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;

  const asAlice = () => ({ context: contextFor(db, alice) });

  const addHost = async (): Promise<TestUser> => {
    const bob = await createUser(db, "bob");
    await insertMember(db, {
      eventId,
      user: bob,
      role: "host",
      status: "active",
    });

    return bob;
  };

  const jobKinds = async () =>
    (await db.query.job.findMany({ columns: { kind: true } })).map(
      ({ kind }) => kind
    );

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
    eventId = (await insertEvent(db)).id;
    await insertMember(db, {
      eventId,
      user: alice,
      role: "organiser",
      status: "active",
    });
    await insertAccount(db, {
      providerId: "google",
      scope: `openid,${CALENDAR},${SHEETS}`,
      user: alice,
      idToken: idTokenWith({ email: "alice.work@gmail.com" }),
    });
  });

  it("links each connector, lists them, and unlinks one", async () => {
    await call(
      appRouter.connection.link,
      { eventId, kind: "google-calendar" },
      asAlice()
    );
    await call(
      appRouter.connection.link,
      { eventId, kind: "google-sheets", spreadsheetId: "picked-1" },
      asAlice()
    );

    expect(
      await call(appRouter.connection.list, { eventId }, asAlice())
    ).toEqual([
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

    await call(
      appRouter.connection.unlink,
      { eventId, kind: "google-sheets" },
      asAlice()
    );

    expect(
      (await call(appRouter.connection.list, { eventId }, asAlice())).map(
        ({ kind }) => kind
      )
    ).toEqual(["google-calendar"]);
  });

  it("runs each connector's own linking: a sheet queues its first sync", async () => {
    await call(
      appRouter.connection.link,
      { eventId, kind: "google-sheets" },
      asAlice()
    );

    expect(await jobKinds()).toEqual(["sheet.sync"]);
  });

  it("links another sheet in place of the first, clearing a refusal", async () => {
    const link = async (spreadsheetId: string) => {
      await call(
        appRouter.connection.link,
        { eventId, kind: "google-sheets", spreadsheetId },
        asAlice()
      );
    };
    await link("picked-1");
    await db.update(eventConnection).set({ brokenAt: new Date() });
    // As if the first sync had run.
    await db.delete(job);

    await link("picked-2");

    expect(
      await call(appRouter.connection.list, { eventId }, asAlice())
    ).toMatchObject([
      { brokenAt: null, settings: { spreadsheetId: "picked-2" } },
    ]);
    expect(await jobKinds()).toEqual(["sheet.sync"]);
  });

  it("tells an organiser's browser how to open Microsoft's picker", async () => {
    await expect(
      call(appRouter.connection.microsoftPicker, { eventId }, asAlice())
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    await insertAccount(db, {
      providerId: "microsoft",
      scope: "Files.ReadWrite",
      user: alice,
      idToken: idTokenWith({ preferred_username: "alice@contoso.com" }),
    });

    expect(
      await call(appRouter.connection.microsoftPicker, { eventId }, asAlice())
    ).toEqual({
      clientId: "microsoft-client",
      loginHint: "alice@contoso.com",
    });
  });

  it("opens the picker as a host's own Microsoft login", async () => {
    const bob = await addHost();
    await insertAccount(db, {
      providerId: "microsoft",
      scope: "Files.ReadWrite",
      user: bob,
      idToken: idTokenWith({ preferred_username: "bob@contoso.com" }),
    });

    expect(
      await call(
        appRouter.connection.microsoftPicker,
        { eventId },
        { context: contextFor(db, bob) }
      )
    ).toEqual({ clientId: "microsoft-client", loginHint: "bob@contoso.com" });
  });

  it("links a workbook the organiser picked", async () => {
    await insertAccount(db, {
      providerId: "microsoft",
      scope: "Files.ReadWrite",
      user: alice,
      idToken: idTokenWith({ preferred_username: "alice@contoso.com" }),
    });

    await call(
      appRouter.connection.link,
      { eventId, kind: "microsoft-excel", workbookId: "picked-1" },
      asAlice()
    );

    expect(
      await call(appRouter.connection.list, { eventId }, asAlice())
    ).toEqual([
      {
        accountEmail: "alice@contoso.com",
        brokenAt: null,
        kind: "microsoft-excel",
        settings: {
          workbookId: "picked-1",
          worksheetId: null,
          responsesWorksheetId: null,
          webUrl: null,
        },
      },
    ]);
    expect(await jobKinds()).toEqual(["excel.sync"]);
  });

  it("refuses a kind it does not know", async () => {
    await expect(
      call(
        appRouter.connection.link,
        // @ts-expect-error: not a connector
        { eventId, kind: "dropbox" },
        asAlice()
      )
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("lets a host see an organiser's connection, replace it with their own and unlink it", async () => {
    const bob = await addHost();
    await insertAccount(db, {
      providerId: "google",
      scope: CALENDAR,
      user: bob,
      idToken: idTokenWith({ email: "bob.work@gmail.com" }),
    });
    const asBob = { context: contextFor(db, bob) };
    const calendar = { eventId, kind: "google-calendar" } as const;
    const { link, list, unlink } = appRouter.connection;
    await call(link, calendar, asAlice());

    expect(await call(list, { eventId }, asBob)).toMatchObject([
      { accountEmail: "alice.work@gmail.com", kind: "google-calendar" },
    ]);

    await call(link, calendar, asBob);

    expect(await call(list, { eventId }, asAlice())).toEqual([
      {
        accountEmail: "bob.work@gmail.com",
        brokenAt: null,
        kind: "google-calendar",
        settings: {},
      },
    ]);

    await call(unlink, calendar, asBob);

    expect(await call(list, { eventId }, asAlice())).toEqual([]);
  });
});
