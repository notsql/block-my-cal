import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    passWithNoTests: true,
    // Faster here than the default of forks.
    pool: "threads",
    // Each file migrates its own PGlite database, which can take seconds while other files do the
    // same.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
