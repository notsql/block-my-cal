import type { Database } from "@bmc/db";
import { job } from "@bmc/db/schema/job";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { SheetsClient } from "../../../src/connectors/google-sheets/client";
import { SheetAccessError } from "../../../src/connectors/google-sheets/client";
import {
  findSheetsConnection,
  setSheetsSettings,
} from "../../../src/connectors/google-sheets/connection";
import {
  linkEventSheet,
  runSheetJobs,
} from "../../../src/connectors/google-sheets/service";
import {
  enqueueSheetSync,
  setConnectionBroken,
  unlinkConnection,
} from "../../../src/services/connection.service";
import type { TestUser } from "../../helpers/db";
import {
  createTestDb,
  createUser,
  findJob,
  insertAccount,
  insertJob,
} from "../../helpers/db";
import type { BookableEvent } from "../../helpers/guest";
import {
  interviewsAt,
  setUpBookableEvent,
  slot,
  submitAs,
} from "../../helpers/guest";

const SHEETS_SCOPE = "https://www.googleapis.com/auth/drive.file";
const COLUMN_NAMES = [
  "Date",
  "Time",
  "Status",
  "Teams",
  "Hosts",
  "Host emails",
  "Guests",
  "Guest emails",
  "Room",
  "Format",
  "Join link",
];
const COLUMNS = COLUMN_NAMES.map((name) => expect.objectContaining({ name }));

const fakeSheets = () => ({
  create: vi.fn<SheetsClient["create"]>(() =>
    Promise.resolve({ spreadsheetId: "created-1", tabId: 0 })
  ),
  ensureTab: vi.fn<SheetsClient["ensureTab"]>(() => Promise.resolve(5)),
  write: vi.fn<SheetsClient["write"]>(() => Promise.resolve()),
});

describe("sheet service", () => {
  let db: Database;
  let setUp: BookableEvent;
  let alice: TestUser;
  let eventId: string;
  let accountId: string;
  let sheets: ReturnType<typeof fakeSheets>;

  const sheetJobs = async () =>
    await db.query.job.findMany({ where: { kind: "sheet.sync" } });

  const sheetRow = async () => await findSheetsConnection(db, eventId);

  const link = async (spreadsheetId?: string) =>
    await linkEventSheet(db, { eventId, userId: alice.id, spreadsheetId });

  const book = async () =>
    await submitAs(db, {
      slug: setUp.slug,
      email: "gina@example.com",
      teamIds: [setUp.techId],
      times: interviewsAt(slot("01:00")),
    });

  // Brings retries forward so the next run picks them up.
  const retryNow = async () => {
    await db.update(job).set({ runAfter: new Date(0) });
  };

  beforeEach(async () => {
    db = await createTestDb();
    setUp = await setUpBookableEvent(db, { name: "Committee interviews" });
    ({ alice, eventId } = setUp);
    accountId = (
      await insertAccount(db, {
        providerId: "google",
        scope: `https://www.googleapis.com/auth/calendar.events,${SHEETS_SCOPE}`,
        user: alice,
      })
    ).id;
    sheets = fakeSheets();
  });

  describe("linkEventSheet", () => {
    it("refuses an organiser who has not let bmc use Google Sheets", async () => {
      const carol = await createUser(db, "carol");
      await insertAccount(db, {
        providerId: "google",
        scope: "https://www.googleapis.com/auth/calendar.events",
        user: carol,
      });

      await expect(
        linkEventSheet(db, { eventId, userId: carol.id })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("links the organiser's Google login and queues the first sync", async () => {
      await link();

      expect(await sheetRow()).toMatchObject({
        accountId,
        settings: { spreadsheetId: null, tabId: null, responsesTabId: null },
        brokenAt: null,
      });
      expect(await sheetJobs()).toHaveLength(1);
    });

    it("keeps a sheet the organiser picked", async () => {
      await link("picked-1");

      expect((await sheetRow())?.settings).toEqual({
        spreadsheetId: "picked-1",
        tabId: null,
        responsesTabId: null,
      });
    });

    it("keeps both tabs when the same sheet is linked again", async () => {
      await link("picked-1");
      const linked = await sheetRow();
      await setSheetsSettings(db, linked?.id ?? "", {
        spreadsheetId: "picked-1",
        tabId: 5,
        responsesTabId: 6,
      });
      await setConnectionBroken(db, linked?.id ?? "", new Date());

      await link("picked-1");

      expect(await sheetRow()).toMatchObject({
        settings: { tabId: 5, responsesTabId: 6 },
        brokenAt: null,
      });
    });
  });

  describe("enqueueSheetSync", () => {
    it("queues nothing for an event with no sheet", async () => {
      await enqueueSheetSync(db, eventId);

      expect(await sheetJobs()).toHaveLength(0);
    });

    it("keeps at most one sync waiting per event", async () => {
      await link();

      await enqueueSheetSync(db, eventId);
      await enqueueSheetSync(db, eventId);

      expect(await sheetJobs()).toHaveLength(1);
    });
  });

  describe("runSheetJobs", () => {
    it("creates a sheet named after the event, then writes every meeting to it", async () => {
      await link();
      await book();

      await runSheetJobs(db, sheets);

      const account = { id: accountId, userId: alice.id };
      expect(sheets.create).toHaveBeenCalledExactlyOnceWith(
        account,
        "Committee interviews"
      );
      expect(sheets.write).toHaveBeenCalledWith(account, "created-1", 0, {
        columns: COLUMNS,
        rows: [
          [
            46_398,
            "09:00 – 09:30",
            "Draft",
            "Tech",
            "alice",
            "alice@example.com",
            "Gina",
            "gina@example.com",
            "",
            "Online",
            "",
          ],
        ],
      });
      expect((await sheetRow())?.settings).toEqual({
        spreadsheetId: "created-1",
        tabId: 0,
        responsesTabId: 5,
      });
      expect(await sheetJobs()).toEqual([]);
    });

    it("adds its own tab to a sheet the organiser picked", async () => {
      await link("picked-1");

      await runSheetJobs(db, sheets);

      expect(sheets.create).not.toHaveBeenCalled();
      expect(sheets.ensureTab).toHaveBeenCalledWith(
        { id: accountId, userId: alice.id },
        "picked-1",
        null
      );
      expect(sheets.write).toHaveBeenCalledWith(
        expect.anything(),
        "picked-1",
        5,
        { columns: COLUMNS, rows: [] }
      );
      expect((await sheetRow())?.settings.tabId).toBe(5);
    });

    it("does nothing once the sheet is disconnected", async () => {
      await link();
      await unlinkConnection(db, eventId, "google-sheets");

      await runSheetJobs(db, sheets);

      expect(sheets.write).not.toHaveBeenCalled();
      expect(await sheetJobs()).toEqual([]);
    });

    it("marks the sheet broken while Google refuses it, and clears the mark once it works", async () => {
      await link("picked-1");
      sheets.ensureTab.mockRejectedValueOnce(
        new SheetAccessError("Google refused access with 404")
      );

      await runSheetJobs(db, sheets);

      expect((await sheetRow())?.brokenAt).toBeInstanceOf(Date);
      expect(await sheetJobs()).toMatchObject([{ status: "pending" }]);

      await retryNow();
      await runSheetJobs(db, sheets);

      expect((await sheetRow())?.brokenAt).toBeNull();
    });

    it("tells how many jobs it claimed, failed ones included", async () => {
      await link();
      await insertJob(db, { kind: "sheet.sync", payload: {} });
      sheets.write.mockRejectedValueOnce(new Error("Google answered 500"));

      expect(await runSheetJobs(db, sheets)).toBe(2);
      expect(await runSheetJobs(db, sheets)).toBe(0);
    });

    it("holds back a sync while the event's sheet is being written, not other events'", async () => {
      await insertJob(db, {
        kind: "sheet.sync",
        payload: { eventId },
        status: "running",
      });
      const held = await insertJob(db, {
        kind: "sheet.sync",
        payload: { eventId },
      });
      const other = await insertJob(db, {
        kind: "sheet.sync",
        payload: { eventId: "evt_other" },
      });

      expect(await runSheetJobs(db, sheets)).toBe(1);
      expect(await findJob(db, held.id)).toEqual(held);
      expect(await findJob(db, other.id)).toBeUndefined();
    });

    it("does not wait for the event's workbook", async () => {
      await link();
      await insertJob(db, {
        kind: "excel.sync",
        payload: { eventId },
        status: "running",
      });

      expect(await runSheetJobs(db, sheets)).toBe(1);
      expect(sheets.write).toHaveBeenCalled();
    });
  });
});
