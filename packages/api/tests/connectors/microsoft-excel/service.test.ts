import type { Database } from "@bmc/db";
import { job } from "@bmc/db/schema/job";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { linkEventSheet } from "../../../src/connectors/google-sheets/service";
import type { ExcelClient } from "../../../src/connectors/microsoft-excel/client";
import { WorkbookAccessError } from "../../../src/connectors/microsoft-excel/client";
import { findExcelConnection } from "../../../src/connectors/microsoft-excel/connection";
import {
  linkEventWorkbook,
  runExcelJobs,
} from "../../../src/connectors/microsoft-excel/service";
import {
  enqueueSheetSync,
  unlinkConnection,
} from "../../../src/services/connection.service";
import type { TestUser } from "../../helpers/db";
import {
  createTestDb,
  createUser,
  findJob,
  idTokenWith,
  insertAccount,
  insertJob,
  insertMember,
} from "../../helpers/db";
import type { BookableEvent } from "../../helpers/guest";
import {
  interviewsAt,
  setUpBookableEvent,
  slot,
  submitAs,
} from "../../helpers/guest";

const PERSONAL_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad";
const BOOK_URL = "https://contoso.test/created-1";

const fakeExcel = () => ({
  create: vi.fn<ExcelClient["create"]>(() =>
    Promise.resolve({
      workbookId: "created-1",
      worksheetId: "Meetings",
      webUrl: BOOK_URL,
    })
  ),
  findUrl: vi.fn<ExcelClient["findUrl"]>(() =>
    Promise.resolve("https://contoso.test/picked-1")
  ),
  ensureTab: vi.fn<ExcelClient["ensureTab"]>(() => Promise.resolve("{5}")),
  write: vi.fn<ExcelClient["write"]>(() => Promise.resolve()),
});

describe("excel service", () => {
  let db: Database;
  let setUp: BookableEvent;
  let alice: TestUser;
  let eventId: string;
  let accountId: string;
  let excel: ReturnType<typeof fakeExcel>;

  const jobsOf = async (kind: "excel.sync" | "sheet.sync") =>
    await db.query.job.findMany({ where: { kind } });

  const linked = async () => await findExcelConnection(db, eventId);

  const link = async (workbookId?: string) =>
    await linkEventWorkbook(db, { eventId, userId: alice.id, workbookId });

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
        providerId: "microsoft",
        scope: "openid,Files.ReadWrite",
        user: alice,
      })
    ).id;
    excel = fakeExcel();
  });

  describe("linkEventWorkbook", () => {
    it("refuses an organiser who has not let bmc use their files", async () => {
      const carol = await createUser(db, "carol");
      await insertAccount(db, {
        providerId: "microsoft",
        scope: "Calendars.ReadWrite",
        user: carol,
      });

      await expect(
        linkEventWorkbook(db, { eventId, userId: carol.id })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("links the organiser's Microsoft login and queues the first sync", async () => {
      await link();

      expect(await linked()).toMatchObject({
        accountId,
        settings: {
          workbookId: null,
          worksheetId: null,
          responsesWorksheetId: null,
          webUrl: null,
        },
        brokenAt: null,
      });
      expect(await jobsOf("excel.sync")).toHaveLength(1);
    });

    it("takes a personal Microsoft account", async () => {
      const dan = await createUser(db, "dan");
      await insertMember(db, {
        eventId,
        user: dan,
        role: "organiser",
        status: "active",
      });
      const personal = await insertAccount(db, {
        providerId: "microsoft",
        scope: "Files.ReadWrite",
        user: dan,
        idToken: idTokenWith({ tid: PERSONAL_TENANT }),
      });

      await linkEventWorkbook(db, { eventId, userId: dan.id });

      expect((await linked())?.accountId).toBe(personal.id);
    });

    it("keeps both tabs when the same workbook is linked again", async () => {
      await link("picked-1");
      await runExcelJobs(db, excel);

      await link("picked-1");

      expect((await linked())?.settings).toEqual({
        workbookId: "picked-1",
        worksheetId: "{5}",
        responsesWorksheetId: "{5}",
        webUrl: "https://contoso.test/picked-1",
      });
    });

    it("forgets both tabs when another workbook is linked", async () => {
      await link("picked-1");
      await runExcelJobs(db, excel);

      await link("picked-2");

      expect((await linked())?.settings).toEqual({
        workbookId: "picked-2",
        worksheetId: null,
        responsesWorksheetId: null,
        webUrl: null,
      });
    });
  });

  describe("queueing", () => {
    it("queues nothing for an event with no workbook", async () => {
      await enqueueSheetSync(db, eventId);

      expect(await jobsOf("excel.sync")).toHaveLength(0);
    });

    it("keeps one sync waiting for each of the event's sheet and workbook", async () => {
      await insertAccount(db, {
        providerId: "google",
        scope: "https://www.googleapis.com/auth/drive.file",
        user: alice,
      });
      await link();
      await linkEventSheet(db, { eventId, userId: alice.id });
      await db.delete(job);

      await enqueueSheetSync(db, eventId);
      await enqueueSheetSync(db, eventId);

      const waiting = await db.query.job.findMany({
        where: { status: "pending" },
      });
      expect(waiting.map(({ kind }) => kind).toSorted()).toEqual([
        "excel.sync",
        "sheet.sync",
      ]);
    });
  });

  describe("runExcelJobs", () => {
    it("creates a workbook named after the event, then writes every meeting to it", async () => {
      await link();
      await submitAs(db, {
        slug: setUp.slug,
        email: "gina@example.com",
        teamIds: [setUp.techId],
        times: interviewsAt(slot("01:00")),
      });

      await runExcelJobs(db, excel);

      const account = { id: accountId, userId: alice.id };
      expect(excel.create).toHaveBeenCalledExactlyOnceWith(
        account,
        "Committee interviews"
      );
      expect(excel.ensureTab).toHaveBeenCalledWith(
        account,
        "created-1",
        "Meetings"
      );
      expect(excel.write).toHaveBeenCalledWith(account, "created-1", "{5}", {
        columns: expect.arrayContaining([
          { name: "Date", type: "date" },
          { name: "Join link", type: "text" },
        ]),
        rows: [
          expect.arrayContaining([46_398, "09:00 – 09:30", "gina@example.com"]),
        ],
      });
      expect((await linked())?.settings).toEqual({
        workbookId: "created-1",
        worksheetId: "{5}",
        responsesWorksheetId: "{5}",
        webUrl: BOOK_URL,
      });
      expect(await jobsOf("excel.sync")).toEqual([]);
    });

    it("makes only one workbook when the first sync fails after creating it", async () => {
      await link();
      excel.ensureTab.mockRejectedValueOnce(
        new Error("Microsoft answered 503")
      );

      await runExcelJobs(db, excel);
      await retryNow();
      await runExcelJobs(db, excel);

      expect(excel.create).toHaveBeenCalledOnce();
      expect(await jobsOf("excel.sync")).toEqual([]);
    });

    it("adds its own tab to a workbook the organiser picked", async () => {
      await link("picked-1");

      await runExcelJobs(db, excel);

      expect(excel.create).not.toHaveBeenCalled();
      expect(excel.ensureTab).toHaveBeenCalledWith(
        { id: accountId, userId: alice.id },
        "picked-1",
        null
      );
      expect((await linked())?.settings).toEqual({
        workbookId: "picked-1",
        worksheetId: "{5}",
        responsesWorksheetId: "{5}",
        webUrl: "https://contoso.test/picked-1",
      });
    });

    it("does nothing once the workbook is disconnected", async () => {
      await link();
      await unlinkConnection(db, eventId, "microsoft-excel");

      await runExcelJobs(db, excel);

      expect(excel.write).not.toHaveBeenCalled();
      expect(await jobsOf("excel.sync")).toEqual([]);
    });

    it("marks the workbook broken while Microsoft refuses it, and clears the mark once it works", async () => {
      await link("picked-1");
      excel.ensureTab.mockRejectedValueOnce(
        new WorkbookAccessError("Microsoft refused access with 403")
      );

      await runExcelJobs(db, excel);

      expect((await linked())?.brokenAt).toBeInstanceOf(Date);
      expect(await jobsOf("excel.sync")).toMatchObject([{ status: "pending" }]);

      await retryNow();
      await runExcelJobs(db, excel);

      expect((await linked())?.brokenAt).toBeNull();
    });

    it("leaves the link alone while the workbook is only locked", async () => {
      await link("picked-1");
      excel.write.mockRejectedValueOnce(new Error("Microsoft answered 423"));

      await runExcelJobs(db, excel);

      expect((await linked())?.brokenAt).toBeNull();
      expect(await jobsOf("excel.sync")).toMatchObject([{ status: "pending" }]);
    });

    it("tells how many jobs it claimed, failed ones included", async () => {
      await link();
      await insertJob(db, { kind: "excel.sync", payload: {} });
      excel.write.mockRejectedValueOnce(new Error("Microsoft answered 500"));

      expect(await runExcelJobs(db, excel)).toBe(2);
      expect(await runExcelJobs(db, excel)).toBe(0);
    });

    it("holds back a sync while the event's workbook is being written", async () => {
      await insertJob(db, {
        kind: "excel.sync",
        payload: { eventId },
        status: "running",
      });
      const held = await insertJob(db, {
        kind: "excel.sync",
        payload: { eventId },
      });

      expect(await runExcelJobs(db, excel)).toBe(0);
      expect(await findJob(db, held.id)).toEqual(held);
    });

    it("does not wait for the event's Google Sheet", async () => {
      await link();
      await insertJob(db, {
        kind: "sheet.sync",
        payload: { eventId },
        status: "running",
      });

      expect(await runExcelJobs(db, excel)).toBe(1);
      expect(excel.write).toHaveBeenCalled();
    });
  });
});
