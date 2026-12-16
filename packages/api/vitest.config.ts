import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    passWithNoTests: true,
    // Each test migrates its own PGlite database, which takes seconds when every package's
    // tests run at once.
    testTimeout: 30_000,
  },
});
