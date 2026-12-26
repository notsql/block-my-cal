import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Route } from "@/routes/_auth/events/$eventId/settings/interviews/index";

import { api, resetApi } from "../../../../../../api-fake";
import { openRoute } from "../../../../../../open-routes";
import { stubPhone } from "../../../../../../stub-phone";
import { eventFixture } from "../../-components/event-fixture";

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const EVENT = eventFixture();
const ADDRESS = `/events/${EVENT.id}/settings/interviews`;

const open = () =>
  openRoute({
    address: ADDRESS,
    blank: [],
    id: "/_auth/events/$eventId/settings/interviews/",
    path: "/events/$eventId/settings/interviews/",
    route: Route,
  });

describe("the interviews settings address", () => {
  beforeEach(() => {
    resetApi();
    api("event.get").mockResolvedValue(EVENT);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(["wide", "phone"])(
    "opens Interviews on a %s screen",
    async (size) => {
      if (size === "phone") {
        stubPhone();
      }

      const { router } = await open();

      await screen.findByRole("heading", { level: 2, name: "Interviews" });
      screen.getByLabelText("Hosts per team");
      expect(router.state.location.pathname).toBe(ADDRESS);
      expect(api("event.get")).toHaveBeenCalledWith({ eventId: EVENT.id });
    }
  );
});
