import { describe, expect, it } from "vitest";

import { robotsTxt } from "@/lib/robots-txt";

const EXPECTED = `User-agent: *
Disallow:

Sitemap: https://bmc.test/sitemap.xml
`;

describe("robotsTxt", () => {
  // Crawlers must be able to open a private page to read its noindex.
  it("allows all crawling and points to the sitemap", () => {
    expect(robotsTxt("https://bmc.test")).toBe(EXPECTED);
  });

  it("has no double slash when the address ends in one", () => {
    expect(robotsTxt("https://bmc.test/")).toBe(EXPECTED);
  });
});
