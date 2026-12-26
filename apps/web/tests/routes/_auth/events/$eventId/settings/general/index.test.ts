import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Route } from "@/routes/_auth/events/$eventId/settings/general/index";

import { api, resetApi } from "../../../../../../api-fake";
import { openRoute } from "../../../../../../open-routes";
import { stubPhone } from "../../../../../../stub-phone";
import { eventFixture } from "../../-components/event-fixture";

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const EVENT = eventFixture();
const ADDRESS = `/events/${EVENT.id}/settings/general`;

const open = () =>
  openRoute({
    address: ADDRESS,
    blank: ["/events/$eventId/settings"],
    id: "/_auth/events/$eventId/settings/general/",
    path: "/events/$eventId/settings/general/",
    route: Route,
  });

describe("the general settings address", () => {
  beforeEach(() => {
    resetApi();
    api("event.get").mockResolvedValue(EVENT);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens General on a phone, with only its own settings", async () => {
    stubPhone();

    const { router } = await open();

    await screen.findByRole("heading", { level: 2, name: "General" });
    screen.getByText("The event's name, dates and time zone.");
    screen.getByLabelText("Event name");
    expect(screen.queryByLabelText("Hosts per team")).toBeNull();
    expect(router.state.location.pathname).toBe(ADDRESS);
  });
});
