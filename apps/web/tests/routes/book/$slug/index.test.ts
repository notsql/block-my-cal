import { expect, it } from "vitest";

import { Route } from "@/routes/book/$slug/index";

import { headMeta } from "../../../head-meta";

// An exact match: the page has no robots, og:url or canonical link of its own.
it("describes the booking page to guests in link previews", async () => {
  const head = await Route.options.head?.({} as never);

  expect(headMeta(head?.meta)).toEqual({
    title: "Book a meeting · notcal",
    "name=description":
      "Pick your teams and every time that suits you. No account needed.",
    "property=og:title": "Book a meeting · notcal",
    "property=og:description":
      "Pick your teams and every time that suits you. No account needed.",
  });
  expect(head?.links ?? []).toEqual([]);
});
