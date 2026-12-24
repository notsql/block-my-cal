import { afterEach, describe, expect, it, vi } from "vitest";

import { pageMeta, publicPageHead } from "@/lib/page-head";

import { headMeta } from "../head-meta";

const PAGE = { title: "A page · notcal", description: "What the page is for." };
const SHARED_META = {
  title: "A page · notcal",
  "name=description": "What the page is for.",
  "property=og:title": "A page · notcal",
  "property=og:description": "What the page is for.",
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("pageMeta", () => {
  it("repeats the title and description for link previews, and sets nothing else", () => {
    expect(headMeta(pageMeta(PAGE))).toEqual(SHARED_META);
  });
});

describe("publicPageHead", () => {
  it.each([
    ["/", "https://bmc.test/"],
    ["/privacy", "https://bmc.test/privacy"],
  ])("lets %s be indexed under its full address", (path, url) => {
    const head = publicPageHead({ ...PAGE, path });

    expect(headMeta(head.meta)).toEqual({
      ...SHARED_META,
      "name=robots": "index, follow",
      "property=og:url": url,
    });
    expect(head.links).toEqual([{ rel: "canonical", href: url }]);
  });

  it.each([
    ["/", "https://bmc.test/"],
    ["/privacy", "https://bmc.test/privacy"],
  ])(
    "has no double slash for %s when the site's address ends in one",
    async (path, url) => {
      vi.stubEnv("VITE_WEB_URL", "https://bmc.test/");
      vi.resetModules();
      const fresh = await import("@/lib/page-head");

      const head = fresh.publicPageHead({ ...PAGE, path });

      expect(headMeta(head.meta)["property=og:url"]).toBe(url);
      expect(head.links).toEqual([{ rel: "canonical", href: url }]);
    }
  );
});
