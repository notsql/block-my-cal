import type { Database } from "@bmc/db";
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

  it("keeps the picker from hosts", async () => {
    const bob = await createUser(db, "bob");
    await insertMember(db, {
      eventId,
      user: bob,
      role: "host",
      status: "active",
    });

    await expect(
      call(
        appRouter.connection.microsoftPicker,
        { eventId },
        { context: contextFor(db, bob) }
      )
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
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

  it("is forbidden to a host", async () => {
    const bob = await createUser(db, "bob");
    await insertMember(db, {
      eventId,
      user: bob,
      role: "host",
      status: "active",
    });
    const asBob = { context: contextFor(db, bob) };
    const forbidden = { code: "FORBIDDEN" };

    await expect(
      call(appRouter.connection.list, { eventId }, asBob)
    ).rejects.toMatchObject(forbidden);
    await expect(
      call(
        appRouter.connection.link,
        { eventId, kind: "google-calendar" },
        asBob
      )
    ).rejects.toMatchObject(forbidden);
    await expect(
      call(
        appRouter.connection.unlink,
        { eventId, kind: "google-calendar" },
        asBob
      )
    ).rejects.toMatchObject(forbidden);
  });
});
