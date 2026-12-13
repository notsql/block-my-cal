import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SettingsMenu } from "@/routes/_auth/events/$eventId/settings/-components/settings-menu";

import { renderWithRouter } from "../../../../../../render-with-router";
import { eventFixture } from "../../-components/event-fixture";

const EVENT_ID = "evt_01jh0000000000000000000000";
const GENERAL = /^General/u;
const TEAMS = /^Teams/u;
const ROOMS = /^Rooms/u;

describe("SettingsMenu", () => {
  it("lists general settings, teams and rooms, each opening its own page", async () => {
    renderWithRouter(
      <SettingsMenu event={eventFixture({ format: "in_person" })} />
    );

    const list = await screen.findByRole("list", { name: "Settings" });
    const links = within(list).getAllByRole("link");

    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      `/events/${EVENT_ID}/settings/general`,
      `/events/${EVENT_ID}/settings/teams`,
      `/events/${EVENT_ID}/settings/rooms`,
    ]);
    within(list).getByRole("link", { name: GENERAL });
    within(list).getByRole("link", { name: TEAMS });
    within(list).getByRole("link", { name: ROOMS });
  });

  it("leaves rooms out of an online event", async () => {
    renderWithRouter(
      <SettingsMenu event={eventFixture({ format: "online" })} />
    );

    const list = await screen.findByRole("list", { name: "Settings" });

    expect(within(list).queryByRole("link", { name: ROOMS })).toBeNull();
  });
});
