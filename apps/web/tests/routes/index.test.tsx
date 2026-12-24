import { screen, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Route } from "@/routes/index";

import { headMeta } from "../head-meta";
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

const WEBSITE = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "notcal",
  url: "https://bmc.test/",
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("Landing page", () => {
  it("tells the whole flow up front", async () => {
    renderWithRouter(<HomePage />);

    await screen.findByRole("heading", {
      level: 1,
      name: "Interview panels, without the spreadsheet.",
    });
    screen.getByText(LANDS_IN_CALENDARS);
  });

  // Search engines read the HTML, so this counts the h1s that aria-hidden keeps from role queries.
  it("has one h1 in its HTML, and still shows the sample event's name", async () => {
    const { container } = renderWithRouter(<HomePage />);

    await screen.findByText("Robotics Society Recruitment");
    const titles = [...container.querySelectorAll("h1")].map(
      (heading) => heading.textContent
    );

    expect(titles).toEqual(["Interview panels, without the spreadsheet."]);
  });

  it("says who pays and who needs an account", async () => {
    renderWithRouter(<HomePage />);

    await screen.findByText(WHO_NEEDS_WHAT);
  });

  it("starts everyone, new or returning, at the same sign-in page", async () => {
    renderWithRouter(<HomePage />);

    const signIn = await screen.findByRole("link", { name: "Sign in" });
    const starts = screen.getAllByRole("link", { name: "Start an event" });

    for (const link of [signIn, ...starts]) {
      expect(link.getAttribute("href")).toBe("/login");
    }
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

  it("tells search engines and link previews what it is and where it lives", async () => {
    const head = await Route.options.head?.({} as never);

    expect(headMeta(head?.meta)).toEqual({
      title: "notcal: interview scheduling for recruitment rounds",
      "name=description":
        "Interview scheduling for recruitment rounds. Guests pick every time that suits them, hosts mark when they are free, and you send the meetings.",
      "name=robots": "index, follow",
      "property=og:title":
        "notcal: interview scheduling for recruitment rounds",
      "property=og:description":
        "Interview scheduling for recruitment rounds. Guests pick every time that suits them, hosts mark when they are free, and you send the meetings.",
      "property=og:url": "https://bmc.test/",
      "script:ld+json": WEBSITE,
    });
    expect(head?.links).toEqual([
      { rel: "canonical", href: "https://bmc.test/" },
    ]);
  });

  it("gives search engines an address without a double slash when the site's address ends in one", async () => {
    vi.stubEnv("VITE_WEB_URL", "https://bmc.test/");
    vi.resetModules();
    const fresh = await import("@/routes/index");

    const head = await fresh.Route.options.head?.({} as never);

    expect(headMeta(head?.meta)["script:ld+json"]).toEqual(WEBSITE);
  });
});
