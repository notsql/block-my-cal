import { describe, expect, it } from "vitest";

import { errorMessage } from "@/lib/error-message";

const FALLBACK = "Something went wrong.";

describe("errorMessage", () => {
  it("drops the API's module tag", () => {
    expect(
      errorMessage(
        new Error("[team] This event already has a team with that name"),
        FALLBACK
      )
    ).toBe("This event already has a team with that name");
  });

  it("drops a tag of several words", () => {
    expect(
      errorMessage(new Error("[guestBooking] That code is not right"), FALLBACK)
    ).toBe("That code is not right");
  });

  it("keeps a message with no tag", () => {
    expect(errorMessage(new Error("Network down"), FALLBACK)).toBe(
      "Network down"
    );
  });

  it("falls back when there is no message", () => {
    expect(errorMessage(new Error("[team] "), FALLBACK)).toBe(FALLBACK);
    expect(errorMessage(null, FALLBACK)).toBe(FALLBACK);
  });
});
