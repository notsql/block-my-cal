// @vitest-environment node
import { fileURLToPath } from "node:url";

import { build } from "vite";
import { describe, expect, it } from "vitest";

const VALIDATOR = /@dicebear\/core\/.*Validator/u;

const entry = fileURLToPath(
  new URL("../../src/lib/avatar.ts", import.meta.url)
);

// Every file that ends up in the browser when the avatar code is built.
const bundledFiles = async () => {
  const files: string[] = [];

  await build({
    build: {
      lib: { entry, formats: ["es"] },
      write: false,
    },
    configFile: false,
    logLevel: "silent",
    plugins: [
      {
        name: "list-bundled-files",
        generateBundle(_, bundle) {
          for (const output of Object.values(bundle)) {
            if (output.type === "chunk") {
              files.push(...output.moduleIds);
            }
          }
        },
      },
    ],
    resolve: { tsconfigPaths: true },
  });

  return files;
};

describe("the avatar bundle", () => {
  it("holds one style's artwork and no DiceBear validators", async () => {
    const files = await bundledFiles();
    const styles = files.filter((file) => file.includes("@dicebear/styles/"));

    expect(styles).toHaveLength(1);
    expect(styles[0]).toContain("notionists-neutral");
    expect(files.filter((file) => VALIDATOR.test(file))).toEqual([]);
  });
});
