// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { Chunk } from "./bundled-chunks";
import { bundledChunks, filesIn, loadedUpFront } from "./bundled-chunks";

const VALIDATOR = /@dicebear\/core\/.*Validator/u;
const DICEBEAR = "@dicebear/";

const dicebearIn = (chunks: Chunk[]) =>
  filesIn(chunks).filter((file) => file.includes(DICEBEAR));

describe("the avatar bundle", () => {
  it("holds one style's artwork and no DiceBear validators", async () => {
    const files = filesIn(await bundledChunks("lib/avatar.ts"));
    const styles = files.filter((file) => file.includes("@dicebear/styles/"));

    expect(styles).toHaveLength(1);
    expect(styles[0]).toContain("notionists-neutral");
    expect(files.filter((file) => VALIDATOR.test(file))).toEqual([]);
  });

  it("is loaded on demand by the avatar component", async () => {
    const chunks = await bundledChunks("components/user-avatar.tsx");

    expect(dicebearIn(chunks)).not.toEqual([]);
    expect(dicebearIn(loadedUpFront(chunks))).toEqual([]);
  });
});
