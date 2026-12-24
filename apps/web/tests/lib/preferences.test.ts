import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import { describe, expect, it } from "vitest";

import { preferencesOf } from "@/lib/preferences";

const CHOSEN = { dateFormat: "ymd", timeFormat: "12h", weekStart: "sunday" };

describe("preferencesOf", () => {
  it("is DD/MM/YYYY, 24-hour and Monday for somebody with none", () => {
    expect(preferencesOf({})).toEqual({
      dateFormat: "dmy",
      timeFormat: "24h",
      weekStart: "monday",
    });
    expect(preferencesOf({})).toEqual(DEFAULT_PREFERENCES);
  });

  it("takes only the preferences from a user", () => {
    const user = { email: "ada@example.com", name: "Ada", ...CHOSEN };

    expect(preferencesOf(user as never)).toEqual(CHOSEN);
  });

  it.each([
    { field: "dateFormat", value: "dym", fallback: "dmy" },
    { field: "timeFormat", value: "", fallback: "24h" },
    { field: "weekStart", value: null, fallback: "monday" },
    { field: "weekStart", value: undefined, fallback: "monday" },
    // Names every object has, but no preference does.
    { field: "dateFormat", value: "constructor", fallback: "dmy" },
  ])(
    "uses the default for a $field of $value and keeps the rest",
    ({ fallback, field, value }) => {
      expect(preferencesOf({ ...CHOSEN, [field]: value } as never)).toEqual({
        ...CHOSEN,
        [field]: fallback,
      });
    }
  );
});
