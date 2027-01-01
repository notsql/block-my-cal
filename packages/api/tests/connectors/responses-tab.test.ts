import type { Database } from "@bmc/db";
import { formItem } from "@bmc/db/schema/form-item";
import type { Guest, NewGuest } from "@bmc/db/schema/guest";
import { guest } from "@bmc/db/schema/guest";
import { guestAnswer } from "@bmc/db/schema/guest-answer";
import { guestSlotChoice } from "@bmc/db/schema/guest-slot-choice";
import { guestTeam } from "@bmc/db/schema/guest-team";
import { job } from "@bmc/db/schema/job";
import type { AnswerValue, FormItemKind } from "@bmc/models/form-item";
import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { createGoogleSheets } from "../../src/connectors/google-sheets/client";
import {
  linkEventSheet,
  runSheetJobs,
} from "../../src/connectors/google-sheets/service";
import { createMicrosoftExcel } from "../../src/connectors/microsoft-excel/client";
import {
  linkEventWorkbook,
  runExcelJobs,
} from "../../src/connectors/microsoft-excel/service";
import { enqueueSheetSync } from "../../src/services/connection.service";
import {
  createTestDb,
  insertAccount,
  insertGuest,
  insertMeeting,
  insertTeam,
} from "../helpers/db";
import { fakeGoogleSheets } from "../helpers/fake-google-sheets";
import { fakeMicrosoftExcel } from "../helpers/fake-microsoft-excel";
import type { FakeSpreadsheets } from "../helpers/fake-spreadsheets";
import type { BookableEvent } from "../helpers/guest";
import { setTimes, setUpBookableEvent, slot } from "../helpers/guest";

const FIXED_COLUMNS = [
  "Name",
  "Email",
  "Status",
  "Teams",
  "Submitted",
  "Times picked",
];
// 11/01/2027 as spreadsheets hold it: whole days since 30/12/1899.
const JAN_11 = 46_398;
const PICKED = "picked-1";
const NOTES = [["Do not touch"], ["Budget: 40"]];

const getAccessToken = () => Promise.resolve("token-1");

const services = [
  {
    name: "Google Sheets",
    account: {
      providerId: "google",
      scope: "https://www.googleapis.com/auth/drive.file",
    },
    cellLimit: 50_000,
    makeFake: fakeGoogleSheets,
    link: async (
      db: Database,
      request: { eventId: string; fileId?: string; userId: string }
    ) => {
      const { fileId, ...rest } = request;
      await linkEventSheet(db, { ...rest, spreadsheetId: fileId });
    },
    run: async (db: Database, { fetch }: FakeSpreadsheets) =>
      await runSheetJobs(db, createGoogleSheets({ fetch, getAccessToken })),
  },
  {
    name: "Microsoft Excel",
    account: { providerId: "microsoft", scope: "Files.ReadWrite" },
    cellLimit: 32_767,
    makeFake: fakeMicrosoftExcel,
    link: async (
      db: Database,
      request: { eventId: string; fileId?: string; userId: string }
    ) => {
      const { fileId, ...rest } = request;
      await linkEventWorkbook(db, { ...rest, workbookId: fileId });
    },
    run: async (db: Database, { fetch }: FakeSpreadsheets) =>
      await runExcelJobs(db, createMicrosoftExcel({ fetch, getAccessToken })),
  },
];

describe.each(services)("the Responses tab in $name", (service) => {
  let db: Database;
  let setUp: BookableEvent;
  let eventId: string;
  let files: FakeSpreadsheets;
  let guestCount: number;

  const link = async (fileId?: string) => {
    await service.link(db, { eventId, fileId, userId: setUp.alice.id });
  };

  const run = async () => {
    await service.run(db, files);
  };

  // Syncs, and fails the test with the reason if the sync failed.
  const sync = async () => {
    await enqueueSheetSync(db, eventId);
    await run();

    const [failed] = await db.query.job.findMany();

    if (failed) {
      throw new Error(`The sync failed: ${failed.lastError}`);
    }
  };

  // Brings a failed sync's retry forward and runs it.
  const retry = async () => {
    await db.update(job).set({ runAfter: new Date(0) });
    await sync();
  };

  const responses = (title = "Responses") => files.rows(PICKED, title);

  const addQuestion = async (
    label: string,
    position: number,
    kind: FormItemKind = "short_text"
  ): Promise<string> => {
    const [row] = await db
      .insert(formItem)
      .values({ eventId, kind, label, position })
      .returning();

    if (!row) {
      throw new Error("Could not create test question");
    }

    return row.id;
  };

  // Guests join a minute apart, in the order they are added here.
  const addGuest = async (
    values: Partial<NewGuest>,
    answers: Record<string, AnswerValue> = {}
  ): Promise<Guest> => {
    guestCount += 1;
    const added = await insertGuest(db, {
      eventId,
      email: `guest${guestCount}@example.com`,
      createdAt: new Date(Date.UTC(2027, 0, 1, 0, guestCount)),
      ...values,
    });
    const rows = Object.entries(answers).map(([itemId, value]) => ({
      guestId: added.id,
      itemId,
      value,
    }));

    if (rows.length > 0) {
      await db.insert(guestAnswer).values(rows);
    }

    return added;
  };

  beforeEach(async () => {
    db = await createTestDb();
    setUp = await setUpBookableEvent(db, { timeZone: "Asia/Singapore" });
    ({ eventId } = setUp);
    await insertAccount(db, { ...service.account, user: setUp.alice });
    files = service.makeFake();
    files.addFile(PICKED, { Notes: NOTES });
    guestCount = 0;
  });

  describe("what it holds", () => {
    beforeEach(async () => {
      await link(PICKED);
    });

    it("gives every guest a row with their details and answers, in the event's zone", async () => {
      const design = await insertTeam(db, eventId, "Design");
      await addQuestion("About you", 1, "section");
      const days = await addQuestion("Which days?", 3, "multi_choice");
      const year = await addQuestion("Year", 2);
      const member = await addQuestion("Member?", 4, "yes_no");
      const paid = await addQuestion("Paid?", 5, "yes_no");
      const gina = await addGuest(
        {
          name: "Gina",
          status: "submitted",
          submittedAt: new Date("2027-01-10T23:30:00Z"),
        },
        {
          [year]: "0123",
          [days]: ["Monday", "Friday"],
          [member]: true,
          [paid]: false,
        }
      );
      await addGuest({ name: "", status: "invited" });
      await db.insert(guestTeam).values([
        { guestId: gina.id, teamId: setUp.techId },
        { guestId: gina.id, teamId: design.id },
      ]);
      await db.insert(guestSlotChoice).values([
        { guestId: gina.id, startsAt: new Date("2027-01-11T02:00:00Z") },
        { guestId: gina.id, startsAt: new Date("2027-01-10T23:00:00Z") },
      ]);
      // Saved on the open link and not booked, so not in the tab.
      await addGuest(
        {
          name: "Not a guest yet",
          email: "drafting@example.com",
          status: "draft",
        },
        { [year]: "4" }
      );

      await sync();

      // The order of a guest's teams is not promised.
      const rows = responses().map((row) =>
        row.with(3, String(row[3]).split(", ").toSorted().join(", "))
      );
      expect(rows).toEqual([
        [...FIXED_COLUMNS, "Year", "Which days?", "Member?", "Paid?"],
        [
          "Gina",
          "guest1@example.com",
          "Unscheduled",
          "Design, Tech",
          JAN_11,
          "11/01/2027 07:00 – 07:30, 11/01/2027 10:00 – 10:30",
          "0123",
          "Monday, Friday",
          "Yes",
          "No",
        ],
        ["", "guest2@example.com", "Invited", "", "", "", "", "", "", ""],
      ]);
    });

    it("shows each range of times picked from its start to its end", async () => {
      const gina = await addGuest({});
      await setTimes(db, gina.id, [
        { startsAt: slot("01:30"), endsAt: slot("04:00") },
        { startsAt: slot("06:00"), endsAt: slot("06:45") },
      ]);

      await sync();

      expect(responses()[1]?.[FIXED_COLUMNS.indexOf("Times picked")]).toBe(
        "11/01/2027 09:30 – 12:00, 11/01/2027 14:00 – 14:45"
      );
    });

    it("names each status as organisers see it", async () => {
      const labels = {
        invited: "Invited",
        submitted: "Unscheduled",
        drafted: "Scheduled",
        sent: "Contacted",
        accepted: "Confirmed",
        unassigned: "No slot found",
        cancelled: "Cancelled",
      } as const;

      for (const status of Object.keys(labels) as (keyof typeof labels)[]) {
        // biome-ignore lint/performance/noAwaitInLoops: guests are added in order.
        await addGuest({ status });
      }

      await sync();

      expect(responses().map((row) => row[2])).toEqual([
        "Status",
        ...Object.values(labels),
      ]);
    });

    it("has its fixed columns when the event has no questions or guests", async () => {
      await sync();

      expect(responses()).toEqual([FIXED_COLUMNS]);
    });

    it("numbers a repeated column name, whatever its case", async () => {
      await addQuestion("Email", 1);
      await addQuestion("email", 2);
      await addQuestion("Colour", 3);
      await addQuestion("colour", 4);

      await sync();

      expect(responses()[0]?.slice(FIXED_COLUMNS.length)).toEqual([
        "Email (2)",
        "email (3)",
        "Colour",
        "colour (2)",
      ]);
    });

    it("keeps names unique when a question is already called what a repeat would be", async () => {
      await addQuestion("Colour", 1);
      await addQuestion("Colour", 2);
      await addQuestion("Colour (2)", 3);

      await sync();

      const names = responses()[0]?.map((name) => String(name).toLowerCase());
      expect(names).toHaveLength(FIXED_COLUMNS.length + 3);
      expect(new Set(names).size).toBe(names?.length);
    });

    it("holds more questions than there are letters", async () => {
      const labels = Array.from({ length: 30 }, (_, at) => `Question ${at}`);
      const ids: string[] = [];

      for (const [at, label] of labels.entries()) {
        // biome-ignore lint/performance/noAwaitInLoops: keeps the IDs in the order asked.
        ids.push(await addQuestion(label, at));
      }

      await addGuest({}, { [ids.at(-1) ?? ""]: "The last answer" });

      await sync();
      // Again, over the table the first sync made.
      await sync();

      const [header, row] = responses();
      expect(header).toEqual([...FIXED_COLUMNS, ...labels]);
      expect(row?.at(-1)).toBe("The last answer");
    });

    it("shows what strangers typed as text on both tabs, never as a formula", async () => {
      const typed = [
        '=HYPERLINK("https://evil.test", "Click")',
        "+1",
        "-1+2",
        "@SUM(A1)",
        "'quoted",
      ];
      const answers: Record<string, string> = {};

      for (const [at, text] of typed.entries()) {
        // biome-ignore lint/performance/noAwaitInLoops: keeps the questions in order.
        answers[await addQuestion(`=${at}+1`, at)] = text;
      }

      const evil = await addGuest({ name: "=1+1" }, answers);
      await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
        guestIds: [evil.id],
      });

      await sync();

      const [header, row] = responses();
      expect(header?.slice(FIXED_COLUMNS.length)).toEqual(
        typed.map((_, at) => `=${at}+1`)
      );
      expect(row?.[0]).toBe("=1+1");
      expect(row?.slice(FIXED_COLUMNS.length)).toEqual(typed);
      expect(files.rows(PICKED, "Meetings")[1]).toContain("=1+1");
    });

    it("cuts text too long for a cell on both tabs", async () => {
      const long = "x".repeat(60_000);
      const essay = await addQuestion("Essay", 1, "long_text");
      const wordy = await addGuest({ name: long }, { [essay]: long });
      await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
        guestIds: [wordy.id],
      });

      await sync();

      const answer = String(responses()[1]?.at(-1));
      const name = files
        .rows(PICKED, "Meetings")[1]
        ?.find((value) => String(value).startsWith("xxx"));

      for (const shown of [answer, String(name)]) {
        // Most of it is still there; the end may say that it was cut.
        expect(shown.startsWith("x".repeat(30_000))).toBe(true);
        expect(shown.length).toBeLessThanOrEqual(service.cellLimit);
      }
    });

    it("leaves nothing behind when questions change and guests go", async () => {
      const year = await addQuestion("Year", 1);
      const course = await addQuestion("Course", 2);
      const diet = await addQuestion("Diet", 3);
      await addGuest(
        { name: "Gina" },
        { [year]: "First", [course]: "Law", [diet]: "Vegan" }
      );
      const hugo = await addGuest({ name: "Hugo" }, { [year]: "Second" });
      await sync();

      await db.delete(formItem).where(eq(formItem.id, year));
      await db
        .update(formItem)
        .set({ label: "Subject", position: 9 })
        .where(eq(formItem.id, course));
      await db.delete(guest).where(eq(guest.id, hugo.id));
      await sync();

      const details = ["Gina", "guest1@example.com", "Unscheduled"];
      expect(responses()).toEqual([
        [...FIXED_COLUMNS, "Diet", "Subject"],
        [...details, "", "", "", "Vegan", "Law"],
      ]);

      await addQuestion("Phone", 10);
      await sync();

      expect(responses()).toEqual([
        [...FIXED_COLUMNS, "Diet", "Subject", "Phone"],
        [...details, "", "", "", "Vegan", "Law", ""],
      ]);
    });
  });

  describe("where it is", () => {
    it("is beside Meetings in a file the first sync makes", async () => {
      await link();

      await sync();
      await sync();

      expect(files.titles("created-2")).toEqual(["Meetings", "Responses"]);
      expect(files.rows("created-2", "Responses")).toEqual([FIXED_COLUMNS]);
    });

    it("never takes over the organiser's own tabs", async () => {
      files.addFile(PICKED, { Responses: NOTES, Meetings: NOTES });
      await link(PICKED);

      await sync();
      await sync();

      expect(files.titles(PICKED).toSorted()).toEqual([
        "Meetings",
        "Meetings 2",
        "Responses",
        "Responses 2",
      ]);
      expect(files.rows(PICKED, "Responses")).toEqual(NOTES);
      expect(files.rows(PICKED, "Meetings")).toEqual(NOTES);
      expect(responses("Responses 2")).toEqual([FIXED_COLUMNS]);
    });

    it("is followed when renamed", async () => {
      await link(PICKED);
      await sync();
      files.renameTab(PICKED, "Responses", "Our applicants");
      await addGuest({ name: "Gina" });

      await sync();

      expect(files.titles(PICKED)).toHaveLength(3);
      expect(responses("Our applicants")[1]?.[0]).toBe("Gina");
    });

    it("is made again when deleted", async () => {
      await link(PICKED);
      await sync();
      files.removeTab(PICKED, "Responses");

      await sync();

      expect(responses()).toEqual([FIXED_COLUMNS]);
      expect(files.titles(PICKED)).toHaveLength(3);
    });

    it("is added for a file linked before there was a Responses tab", async () => {
      await link(PICKED);
      await sync();
      files.removeTab(PICKED, "Responses");
      await db.execute(
        sql`update event_connection set settings = settings - 'responsesTabId' - 'responsesWorksheetId'`
      );

      await sync();

      expect(files.titles(PICKED)).toEqual(["Notes", "Meetings", "Responses"]);
    });

    it("is kept, with Meetings, when the same file is linked again", async () => {
      await link(PICKED);
      await sync();
      files.renameTab(PICKED, "Responses", "Our applicants");
      files.renameTab(PICKED, "Meetings", "Our interviews");

      await link(PICKED);
      await sync();

      expect(files.titles(PICKED)).toEqual([
        "Notes",
        "Our interviews",
        "Our applicants",
      ]);
    });

    it("is made anew in a different file, over none of its tabs", async () => {
      // As many tabs as the first file ends up with, so their IDs are the same.
      files.addFile("picked-2", { One: NOTES, Two: NOTES, Three: NOTES });
      await link(PICKED);
      await sync();

      await link("picked-2");
      await sync();

      expect(files.titles("picked-2").toSorted()).toEqual([
        "Meetings",
        "One",
        "Responses",
        "Three",
        "Two",
      ]);

      for (const title of ["One", "Two", "Three"]) {
        expect(files.rows("picked-2", title)).toEqual(NOTES);
      }
    });

    it.each([
      ["adding", "add"],
      ["writing", "write"],
    ] as const)(
      "is made once, as is Meetings, when %s it fails the first time",
      async (_step, step) => {
        await link(PICKED);
        files.failOnce(step, "Responses");

        await run();

        expect(await db.query.job.findMany()).toMatchObject([
          { status: "pending", lastError: expect.stringContaining("503") },
        ]);

        await retry();

        expect(files.titles(PICKED).toSorted()).toEqual([
          "Meetings",
          "Notes",
          "Responses",
        ]);
        expect(responses()).toEqual([FIXED_COLUMNS]);
      }
    );
  });
});
