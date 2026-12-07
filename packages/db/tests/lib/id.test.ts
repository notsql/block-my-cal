import { describe, expect, it } from "vitest";

import { newId } from "../../src/lib/id";

const SUFFIX_LENGTH = 26;
const CROCKFORD_LOWER = /^[0-9a-hjkmnp-tv-z]+$/u;

describe("newId", () => {
  it("starts with the prefix and an underscore", () => {
    expect(newId("evt").startsWith("evt_")).toBe(true);
  });

  it("has a 26-character suffix", () => {
    const [, suffix] = newId("mtg").split("_");

    expect(suffix).toHaveLength(SUFFIX_LENGTH);
  });

  it("uses only lowercase Crockford base32 in the suffix", () => {
    const [, suffix] = newId("gst").split("_");

    expect(suffix).toMatch(CROCKFORD_LOWER);
  });

  it("is unique", () => {
    const ids = Array.from({ length: 1000 }, () => newId("job"));

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("sorts in creation order", () => {
    const ids = Array.from({ length: 1000 }, () => newId("blk"));

    expect([...ids].sort()).toEqual(ids);
  });
});
