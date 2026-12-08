import { newId } from "@bmc/db/lib/id";
import { describe, expect, it } from "vitest";

import { idSchema } from "../../src/lib/id";

describe("idSchema", () => {
  it("accepts an ID with its own prefix", () => {
    const id = newId("evt");

    expect(idSchema("evt").parse(id)).toBe(id);
  });

  it("rejects an ID with another prefix", () => {
    expect(idSchema("evt").safeParse(newId("mtg")).success).toBe(false);
  });

  it("rejects a suffix of the wrong length", () => {
    expect(idSchema("evt").safeParse("evt_01jf8z3k").success).toBe(false);
  });

  it("rejects characters outside Crockford base32", () => {
    const id = `evt_${"u".repeat(26)}`;

    expect(idSchema("evt").safeParse(id).success).toBe(false);
  });
});
