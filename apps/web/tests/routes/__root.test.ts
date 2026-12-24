import { afterEach, describe, expect, it, vi } from "vitest";

import { Route } from "@/routes/__root";

import { headMeta } from "../head-meta";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("root head", () => {
  it("gives the browser the notcal icon", async () => {
    const head = await Route.options.head?.({} as never);

    expect(head?.links).toContainEqual({
      rel: "icon",
      href: "/favicon.svg",
      type: "image/svg+xml",
    });
  });

  it("keeps pages out of search unless they say otherwise", async () => {
    const head = await Route.options.head?.({} as never);

    expect(headMeta(head?.meta)["name=robots"]).toBe("noindex");
  });

  it("gives every page a link preview", async () => {
    const head = await Route.options.head?.({} as never);

    expect(headMeta(head?.meta)).toMatchObject({
      title: "notcal",
      "name=description":
        "Schedule recruitment interviews with panels drawn from your teams. Hosts join free; guests book from one link.",
      "property=og:site_name": "notcal",
      "property=og:type": "website",
      "property=og:locale": "en_GB",
      "property=og:image": "https://bmc.test/og.png",
      "property=og:image:width": "1200",
      "property=og:image:height": "630",
      "property=og:image:alt":
        "notcal: interview panels, without the spreadsheet",
      "name=twitter:card": "summary_large_image",
    });
  });

  // Every page would inherit these, and claim to be the same page.
  it("leaves the preview title and address to each page", async () => {
    const head = await Route.options.head?.({} as never);
    const meta = headMeta(head?.meta);

    expect(meta).toHaveProperty(["property=og:site_name"]);
    expect(meta).not.toHaveProperty(["property=og:title"]);
    expect(meta).not.toHaveProperty(["property=og:url"]);
    expect(head?.links?.map((link) => link?.rel)).not.toContain("canonical");
  });

  it("has no double slash in the image address when the site's address ends in one", async () => {
    vi.stubEnv("VITE_WEB_URL", "https://bmc.test/");
    vi.resetModules();
    const fresh = await import("@/routes/__root");

    const head = await fresh.Route.options.head?.({} as never);

    expect(headMeta(head?.meta)["property=og:image"]).toBe(
      "https://bmc.test/og.png"
    );
  });
});
