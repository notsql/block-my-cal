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

  it("takes whether guests can change their times after it, or neither", () => {
    expect(parse({ allowLateChanges: true }).data).toMatchObject({
      allowLateChanges: true,
    });
    expect(parse({ allowLateChanges: "yes" }).success).toBe(false);
    expect(parse({}).success).toBe(true);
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
