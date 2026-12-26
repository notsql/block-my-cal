import { eventSettingsSchema } from "@bmc/models/event";
import { describe, expect, it } from "vitest";

import { eventSettings } from "../helpers/db";

const parse = (rules: object) =>
  eventSettingsSchema.safeParse({ ...eventSettings, ...rules });

const addresses = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => `guest${index}@example.com`);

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
