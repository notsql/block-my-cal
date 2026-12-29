// @vitest-environment node
import { describe, expect, it } from "vitest";

import { bundledChunks, filesIn, loadedUpFront } from "./bundled-chunks";

const EDITOR =
  /\/(?:@tiptap\/|prosemirror-|linkifyjs\/)|\/packages\/ui\/src\/components\/editor\//u;
const MARKDOWN = /\/(?:react-markdown|micromark[^/]*)\//u;

describe("the bundle every form shares", () => {
  it("leaves the rich text editor to be loaded on demand", async () => {
    const chunks = await bundledChunks("components/form/use-app-form.ts");
    const upFront = filesIn(loadedUpFront(chunks));

    expect(filesIn(chunks).some((file) => EDITOR.test(file))).toBe(true);
    expect(upFront.filter((file) => EDITOR.test(file))).toEqual([]);
    expect(upFront.filter((file) => MARKDOWN.test(file))).toEqual([]);
  });
});
