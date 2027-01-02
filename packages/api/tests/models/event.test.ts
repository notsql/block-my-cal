import {
  eventSettingsSchema,
  formMessageSchema,
  MAX_FORM_MESSAGE_LENGTH,
} from "@bmc/models/event";
import { describe, expect, it } from "vitest";

import { eventSettings } from "../helpers/db";

const parse = (rules: object) =>
  eventSettingsSchema.safeParse({ ...eventSettings, ...rules });

const addresses = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => `guest${index}@example.com`);

it.each([
  "allowLateChanges",
  "allowedEmails",
  "changeScope",
  "endTime",
  "startTime",
  "thankYouMessage",
  "verifyEmail",
])("eventSettingsSchema needs %s", (setting) => {
  expect(parse({}).success).toBe(true);
  expect(
    parse({ [setting]: undefined }).error?.issues.map(({ path }) => path)
  ).toEqual([[setting]]);
});

describe("eventSettingsSchema booking deadline", () => {
  it.each([
    ["immediate", "2027-01-08T18:00"],
    ["immediate", null],
    ["bulk", "2027-01-08T18:00"],
    ["bulk", null],
  ])("takes %s mode with the deadline %j", (mode, bulkDeadline) => {
    const parsed = parse({ bulkDeadline, mode });

    expect(parsed.error?.issues ?? []).toEqual([]);
    expect(parsed.data).toMatchObject({ bulkDeadline, mode });
  });

  it("takes whether guests can change their times after it", () => {
    expect(parse({ allowLateChanges: true }).data).toMatchObject({
      allowLateChanges: true,
    });
    expect(parse({ allowLateChanges: "yes" }).success).toBe(false);
  });
});

describe("eventSettingsSchema what guests can change", () => {
  it.each([
    ["nothing", true],
    ["times_only", true],
    ["times_and_answers", true],
    ["answers_only", false],
    [null, false],
  ])("is one of three choices (%s: %s)", (changeScope, isTaken) => {
    const parsed = parse({ changeScope });

    expect(parsed.success).toBe(isTaken);
    expect(parsed.data?.changeScope).toBe(isTaken ? changeScope : undefined);
  });
});

describe("eventSettingsSchema working hours", () => {
  const issuesWith = (rules: object) =>
    (parse(rules).error?.issues ?? []).map(({ message, path }) => ({
      message,
      path,
    }));

  it("takes a time or none", () => {
    expect(parse({ startTime: "09:30", endTime: null }).data).toMatchObject({
      startTime: "09:30",
      endTime: null,
    });
  });

  it.each(["9:30", "25:00", "09:60", "09:30:00", ""])(
    "refuses %j as a time",
    (time) => {
      expect(issuesWith({ startTime: time })).toMatchObject([
        { path: ["startTime"] },
      ]);
      expect(issuesWith({ endTime: time })).toMatchObject([
        { path: ["endTime"] },
      ]);
    }
  );

  it.each([
    ["one day", "2027-01-11"],
    ["several days", "2027-01-15"],
    ["no end date", null],
  ])("must end after they start, with %s", (_case, endsOn) => {
    const refused = [
      { message: "End after the start time", path: ["endTime"] },
    ];
    const issuesUntil = (endTime: string) =>
      issuesWith({
        startsOn: "2027-01-11",
        endsOn,
        startTime: "09:30",
        endTime,
      });

    expect(issuesUntil("09:00")).toEqual(refused);
    expect(issuesUntil("09:30")).toEqual(refused);
    expect(issuesUntil("09:31")).toEqual([]);
  });
});

describe("eventSettingsSchema thank-you message", () => {
  it("is trimmed, and takes up to 5000 characters", () => {
    expect(
      parse({ thankYouMessage: " Thanks!\n\nSee you. \n" }).data
    ).toMatchObject({ thankYouMessage: "Thanks!\n\nSee you." });
    expect(parse({ thankYouMessage: "a".repeat(5001) }).success).toBe(false);
  });
});

describe("eventSettingsSchema email rules", () => {
  it("trims, lowercases and drops duplicates from the allowed emails", () => {
    const parsed = parse({
      allowedEmails: [
        " Gina@Example.com ",
        "@U.NUS.edu",
        "gina@example.com",
        "@u.nus.edu ",
      ],
      verifyEmail: true,
    });

    expect(parsed.data).toMatchObject({
      allowedEmails: ["gina@example.com", "@u.nus.edu"],
      verifyEmail: true,
    });
  });

  it.each(["gina", "u.nus.edu", "gina@", "@", "", "@u nus.edu", "a@b@c.com"])(
    "refuses the allowed email %j",
    (entry) => {
      const parsed = parse({ allowedEmails: [entry] });

      expect(
        (parsed.error?.issues ?? []).map(({ message }) => message)
      ).toContain(
        "Enter an address like name@example.com or a domain like @example.com"
      );
    }
  );

  it("takes up to 500 allowed emails", () => {
    expect(parse({ allowedEmails: addresses(500) }).data).toMatchObject({
      allowedEmails: addresses(500),
    });
    expect(parse({ allowedEmails: addresses(501) }).success).toBe(false);
  });
});

describe("formMessageSchema", () => {
  it("trims the ends, keeping line breaks inside", () => {
    expect(formMessageSchema.parse(" \n Welcome!\n\nBring ID. \n")).toBe(
      "Welcome!\n\nBring ID."
    );
  });

  it.each(["", " \n "])("takes %j as no message", (message) => {
    expect(formMessageSchema.parse(message)).toBe("");
  });

  it("takes up to 5000 characters, counted once trimmed", () => {
    const longest = "a".repeat(5000);

    expect(MAX_FORM_MESSAGE_LENGTH).toBe(5000);
    expect(formMessageSchema.parse(longest)).toBe(longest);
    expect(formMessageSchema.parse(`  ${longest}\n`)).toBe(longest);
    expect(
      formMessageSchema
        .safeParse(`${longest}a`)
        .error?.issues.map(({ message }) => message)
    ).toEqual(["Keep the message under 5001 characters"]);
  });

  it.each([null, undefined, 5])("refuses %j", (message) => {
    expect(formMessageSchema.safeParse(message).success).toBe(false);
  });
});
