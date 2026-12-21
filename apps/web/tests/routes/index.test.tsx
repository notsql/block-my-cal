import { screen, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";

import { Route } from "@/routes/index";

import { renderWithRouter } from "../render-with-router";

const HomePage = Route.options.component as ComponentType;
const LANDS_IN_CALENDARS = /the meeting lands in everyone's calendar/u;
const WHO_NEEDS_WHAT =
  /Hosts join free\. Guests need no account: if you have a booking link, just open it\./u;
const IN_BULK = /one at a time or in bulk/u;
const TWO_LINKS = /an invite for hosts and a booking page for guests/u;
const ANY_CALENDAR_APP = /any calendar app/u;
const PANEL_FREE = /every team they picked has interviewers free/u;
const ONE_WAY_SHEET = /Edits in the sheet are not read back\./u;

describe("Landing page", () => {
  it("tells the whole flow up front", async () => {
    renderWithRouter(<HomePage />);

    await screen.findByRole("heading", {
      level: 1,
      name: "Interview panels, without the spreadsheet.",
    });
    screen.getByText(LANDS_IN_CALENDARS);
  });

  it("says who pays and who needs an account", async () => {
    renderWithRouter(<HomePage />);

    await screen.findByText(WHO_NEEDS_WHAT);
  });

  it("puts how it works before the comparison", async () => {
    renderWithRouter(<HomePage />);

    await screen.findByRole("heading", { level: 1 });
    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);

    expect(headings.slice(0, 2)).toEqual([
      "Three roles. Two links.",
      "Why not just Forms and a sheet?",
    ]);
  });

  it("compares notcal with Forms and a sheet", async () => {
    renderWithRouter(<HomePage />);

    await screen.findByRole("heading", {
      name: "Why not just Forms and a sheet?",
    });
    const table = screen.getByRole("table");

    within(table).getByRole("columnheader", { name: "The usual way" });
    within(table).getByRole("columnheader", { name: "With notcal" });
    expect(within(table).getAllByRole("row")).toHaveLength(5);
    within(table).getByText(PANEL_FREE);
  });

  it("names the two links and says each fact once", async () => {
    renderWithRouter(<HomePage />);

    await screen.findByRole("heading", { name: "Three roles. Two links." });
    screen.getByText(IN_BULK);
    screen.getByText(TWO_LINKS);
    expect(screen.queryByText(ANY_CALENDAR_APP)).toBeNull();
  });

  it("lists the tools notcal works with", async () => {
    renderWithRouter(<HomePage />);

    await screen.findByRole("heading", {
      name: "Works with what you already use",
    });
    for (const tool of ["Google Calendar", "Google Sheets", "Any calendar"]) {
      screen.getByText(tool, { selector: "dt" });
    }
    screen.getByText(ONE_WAY_SHEET);
  });
});
