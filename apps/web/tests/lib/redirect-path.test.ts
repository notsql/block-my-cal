import { describe, expect, it } from "vitest";

import { redirectPath } from "@/lib/redirect-path";

describe("redirectPath", () => {
  it("accepts a path on this site", () => {
    expect(redirectPath.safeParse("/invite/tok_abc").success).toBe(true);
  });

  it.each([
    "https://example.com",
    "//example.com",
    "/\\example.com",
    "invite/tok_abc",
    "javascript:alert(1)",
  ])("refuses %s", (value) => {
    expect(redirectPath.safeParse(value).success).toBe(false);
  });
});
