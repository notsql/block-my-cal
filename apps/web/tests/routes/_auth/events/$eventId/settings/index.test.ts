import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Route } from "@/routes/_auth/events/$eventId/settings/index";

import { api, resetApi } from "../../../../../api-fake";
import { openRoute } from "../../../../../open-routes";
import { stubPhone } from "../../../../../stub-phone";
import { eventFixture } from "../-components/event-fixture";

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../api-fake")).apiFake
);

const INTERVIEWS = /^Interviews/u;
const EVENT = eventFixture();
const ADDRESS = `/events/${EVENT.id}/settings`;

const open = () =>
  openRoute({
    address: ADDRESS,
    blank: [],
    id: "/_auth/events/$eventId/settings/",
    path: "/events/$eventId/settings/",
    route: Route,
  });

describe("the settings address", () => {
  beforeEach(() => {
    resetApi();
    api("event.get").mockResolvedValue(EVENT);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens General on a wide screen, with only its own settings", async () => {
    await open();

    await screen.findByRole("heading", { level: 2, name: "General" });
    screen.getByText("The event's name, dates and time zone.");
    screen.getByLabelText("Event name");
    expect(screen.queryByLabelText("Hosts per team")).toBeNull();
  });

  it("opens the list of settings pages on a phone", async () => {
    stubPhone();

    await open();

    await screen.findByRole("list", { name: "Settings" });
    screen.getByRole("link", { name: INTERVIEWS });
    expect(screen.queryByLabelText("Event name")).toBeNull();
  });
});
