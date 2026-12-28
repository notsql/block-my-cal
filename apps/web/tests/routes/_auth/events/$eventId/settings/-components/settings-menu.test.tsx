import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SettingsMenu } from "@/routes/_auth/events/$eventId/settings/-components/settings-menu";

import { renderWithRouter } from "../../../../../../render-with-router";
import { eventFixture } from "../../-components/event-fixture";

const EVENT_ID = "evt_01jh0000000000000000000000";
const ROOMS = /^Rooms/u;
const CONNECTORS = /^Connectors/u;

describe("SettingsMenu", () => {
  it("lists general, interviews, booking, teams, rooms and connectors, each opening its own page", async () => {
    renderWithRouter(
      <SettingsMenu event={eventFixture({ format: "in_person" })} />
    );

    const list = await screen.findByRole("list", { name: "Settings" });
    const links = within(list).getAllByRole("link");

    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      `/events/${EVENT_ID}/settings/general`,
      `/events/${EVENT_ID}/settings/interviews`,
      `/events/${EVENT_ID}/settings/booking`,
      `/events/${EVENT_ID}/settings/teams`,
      `/events/${EVENT_ID}/settings/rooms`,
      `/events/${EVENT_ID}/settings/connectors`,
    ]);
    expect(links.map((link) => link.textContent)).toEqual([
      "GeneralName, dates and time zone",
      "InterviewsLength, format and panels",
      "BookingWho can book, and drafting meetings",
      "TeamsThe teams guests choose to meet",
      "RoomsWhere in-person meetings happen",
      "ConnectorsCalendars, spreadsheets and video calls",
    ]);
  });

  it("shows a host interviews and booking, but not rooms or connectors", async () => {
    renderWithRouter(
      <SettingsMenu
        event={eventFixture({ format: "in_person", role: "host" })}
      />
    );

    const list = await screen.findByRole("list", { name: "Settings" });

    expect(
      within(list)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
    ).toEqual([
      `/events/${EVENT_ID}/settings/general`,
      `/events/${EVENT_ID}/settings/interviews`,
      `/events/${EVENT_ID}/settings/booking`,
      `/events/${EVENT_ID}/settings/teams`,
    ]);
  });

  it("leaves connectors out for a host", async () => {
    renderWithRouter(<SettingsMenu event={eventFixture({ role: "host" })} />);

    const list = await screen.findByRole("list", { name: "Settings" });

    expect(within(list).queryByRole("link", { name: CONNECTORS })).toBeNull();
  });

  it("still lists rooms for an online event", async () => {
    renderWithRouter(
      <SettingsMenu event={eventFixture({ format: "online" })} />
    );

    const list = await screen.findByRole("list", { name: "Settings" });

    expect(
      within(list).getByRole("link", { name: ROOMS }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/settings/rooms`);
  });
});
