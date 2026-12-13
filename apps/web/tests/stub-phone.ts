import { vi } from "vitest";

// A phone fails every min-width query, so screens switch to their narrow layout.
export const stubPhone = (): void => {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: !query.includes("min-width"),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList
  );
};
