import { vi } from "vitest";

const stubQueries = (matches: (query: string) => boolean): void => {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: matches(query),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList
  );
};

// A phone fails every min-width query, so screens switch to their narrow layout. It asks for
// reduced motion too.
export const stubPhone = (): void => {
  stubQueries((query) => !query.includes("min-width"));
};

// A phone whose owner has not asked for reduced motion.
export const stubPhoneWithMotion = (): void => {
  stubQueries(
    (query) =>
      !(query.includes("min-width") || query.includes("reduced-motion"))
  );
};
