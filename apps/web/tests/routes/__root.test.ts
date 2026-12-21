import { describe, expect, it } from "vitest";

import { Route } from "@/routes/__root";

describe("root head", () => {
  it("gives the browser the notcal icon", async () => {
    const head = await Route.options.head?.({} as never);

    expect(head?.links).toContainEqual({
      rel: "icon",
      href: "/favicon.svg",
      type: "image/svg+xml",
    });
  });
});
