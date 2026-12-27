import { waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { Route } from "@/routes/_auth/events/$eventId/index";

import { api, resetApi } from "../../../../api-fake";
import { openRoute } from "../../../../open-routes";
import { eventFixture } from "./-components/event-fixture";

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../api-fake")).apiFake
);

const EVENT = eventFixture();

beforeEach(() => {
  resetApi();
  api("event.get").mockResolvedValue(EVENT);
});

it("opens an event on its form, which takes its place in the history", async () => {
  const { router } = await openRoute({
    address: `/events/${EVENT.id}`,
    blank: ["/events/$eventId/form"],
    id: "/_auth/events/$eventId/",
    path: "/events/$eventId/",
    route: Route,
  });

  await waitFor(() => {
    expect(router.state.location.pathname).toBe(`/events/${EVENT.id}/form`);
  });
  expect(router.history.length).toBe(1);
});
