import type { EventSettings } from "@bmc/models/event";
import { screen, waitFor, within } from "@testing-library/react";

import { click } from "../../../../../../click";
import { press, settle } from "./form-page";

// What the event's settings are, as `event.update` takes them.
export const SETTINGS: EventSettings = {
  access: "invite_only",
  allowLateChanges: false,
  allowedEmails: ["@example.com"],
  autoReassign: true,
  // In the event's own time zone.
  bulkDeadline: "2027-01-20T18:00",
  changeScope: "times_only",
  endTime: "17:00",
  endsOn: "2027-01-23",
  format: "hybrid",
  groupCap: 3,
  hostsPerTeam: 2,
  maxTeams: 2,
  mode: "bulk",
  name: "Robotics Society Recruitment",
  requireRoom: true,
  slotMinutes: 45,
  startTime: "09:00",
  startsOn: "2027-01-09",
  thankYouMessage: "See you there.",
  timeZone: "Asia/Singapore",
  verifyEmail: true,
};

// The event with those settings, which closes.
export const EVENT = {
  ...SETTINGS,
  bulkDeadline: new Date("2027-01-20T10:00:00Z"),
};

export const queryFacts = () =>
  screen.queryByRole("list", { name: "Event details" });

export const facts = () =>
  within(screen.getByRole("list", { name: "Event details" }))
    .getAllByRole("listitem")
    .map(({ textContent }) => textContent);

// Picks a day of the month shown, which closes the calendar.
export const pickDay = async (opener: string, day: number) => {
  press(opener);
  const cell = within(await screen.findByRole("grid"))
    .getAllByRole("button")
    .find(({ textContent }) => textContent === String(day));

  if (cell === undefined) {
    throw new Error(`No day ${day} in the calendar`);
  }

  click(cell);
  await waitFor(() => {
    if (screen.queryByRole("grid") !== null) {
      throw new Error("The calendar is still open");
    }
  });
  await settle();
};
