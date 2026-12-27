import type { EventSettings } from "@bmc/models/event";
import { screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";

import { click } from "../../../../../../click";
import { openClock } from "../../../../../../clock-combobox";
import { button, editor, press, settle } from "./form-page";

export const NAME = "Robotics Society Recruitment";

// What the event's settings are, as `event.update` takes them.
export const SETTINGS: EventSettings = {
  access: "invite_only",
  allowLateChanges: false,
  allowedEmails: ["@example.com"],
  autoReassign: true,
  // In the event's own time zone.
  bulkDeadline: "2027-01-20T18:00",
  endsOn: "2027-01-23",
  format: "hybrid",
  groupCap: 3,
  hostsPerTeam: 2,
  maxTeams: 2,
  mode: "bulk",
  name: NAME,
  requireRoom: true,
  slotMinutes: 45,
  startsOn: "2027-01-09",
  timeZone: "Asia/Singapore",
  verifyEmail: true,
};

// The event with those settings, which has every fact there is.
export const EVENT = {
  ...SETTINGS,
  bulkDeadline: new Date("2027-01-20T10:00:00Z"),
};

export const SHOWN = [
  "09/01/2027\u2009–\u200923/01/2027",
  "45 minutes",
  "Online and in person",
  "Singapore Time",
  "Choices close 20/01/2027 18:00",
];

export const factList = () =>
  screen.getByRole("list", { name: "Event details" });

export const factItems = () => within(factList()).getAllByRole("listitem");

export const facts = () => factItems().map(({ textContent }) => textContent);

export const waitForFacts = async (expected: string[]) => {
  await waitFor(() => {
    expect(facts()).toEqual(expected);
  });
};

const pickOption = async (list: HTMLElement, name: string) => {
  click(within(list).getByRole("option", { name }));
  await waitFor(() => {
    expect(screen.queryByRole("listbox")).toBeNull();
  });
  await settle();
};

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
    expect(screen.queryByRole("grid")).toBeNull();
  });
  await settle();
};

export const pickTimeZone = async (timeZone: string) => {
  await pickOption(await openClock("Time zone"), timeZone);
};

export const pickTime = async (time: string) => {
  click(screen.getByRole("combobox", { name: "Time" }));
  await pickOption(await screen.findByRole("listbox"), time);
};

export const pickFormat = async (name: string) => {
  click(screen.getByRole("radio", { name }));
  await settle();
};

export const pickLength = async (name: string) => {
  press(name);
  await settle();
};

export interface Fact {
  // Makes one change in its open editor.
  change: () => Promise<void>;
  // What that change does to the settings.
  changed: Partial<EventSettings>;
  edit: string;
  // The field in its open editor.
  field: () => HTMLElement;
  // Its place in the list.
  index: number;
  // How it reads after the change.
  shown: string;
}

export const DATES: Fact = {
  change: () => pickDay("Dates", 12),
  changed: { endsOn: "2027-01-12" },
  edit: "Edit dates",
  field: () => button("Dates"),
  index: 0,
  shown: "09/01/2027\u2009–\u200912/01/2027",
};

export const LENGTH: Fact = {
  change: () => pickLength("60 min"),
  changed: { slotMinutes: 60 },
  edit: "Edit meeting length",
  field: () => screen.getByRole("group", { name: "Interview length" }),
  index: 1,
  shown: "60 minutes",
};

export const FORMAT: Fact = {
  change: () => pickFormat("In person"),
  changed: { format: "in_person" },
  edit: "Edit format",
  field: () => screen.getByRole("group", { name: "Format" }),
  index: 2,
  shown: "In person",
};

export const TIME_ZONE: Fact = {
  change: () => pickTimeZone("Europe/London"),
  changed: { timeZone: "Europe/London" },
  edit: "Edit time zone",
  field: () => screen.getByRole("combobox", { name: "Time zone" }),
  index: 3,
  shown: "United Kingdom Time",
};

export const DEADLINE: Fact = {
  change: () => pickDay("Bookings close on", 21),
  changed: { bulkDeadline: "2027-01-21T18:00" },
  edit: "Edit deadline",
  field: () => button("Bookings close on"),
  index: 4,
  shown: "Choices close 21/01/2027 18:00",
};

export const FACTS = [DATES, LENGTH, FORMAT, TIME_ZONE, DEADLINE].map(
  (fact) => [fact.edit, fact] as const
);

export const shownAfter = ({ index, shown }: Fact) => SHOWN.with(index, shown);

// Focus is somewhere in a field, which may be a group of choices.
export const waitForFocusIn = async (field: () => HTMLElement) => {
  await waitFor(() => {
    expect(field().contains(document.activeElement)).toBe(true);
  });
};

// Something in the open editor that takes keys.
export const firstControl = (): HTMLElement => {
  const control = editor().querySelector<HTMLElement>(
    "button, input, [role=radio]"
  );

  if (control === null) {
    throw new Error("The open editor has no controls");
  }

  return control;
};
