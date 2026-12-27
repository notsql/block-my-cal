import { screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Route } from "@/routes/index";

import { headMeta } from "../head-meta";
import { renderWithRouter } from "../render-with-router";

const HomePage = Route.options.component as ComponentType;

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
  // Search engines read the HTML, so this counts the h1s that aria-hidden keeps from role queries.
  it("has one h1 in its HTML, and still shows the sample event's name", async () => {
    const { container } = renderWithRouter(<HomePage />);

    await screen.findByText("Robotics Society Recruitment");
    const titles = [...container.querySelectorAll("h1")].map(
      (heading) => heading.textContent
    );

    expect(titles).toEqual(["Interview panels, without the spreadsheet."]);
  });

  it("starts everyone, new or returning, at the same sign-in page", async () => {
    renderWithRouter(<HomePage />);

    const signIn = await screen.findByRole("link", { name: "Sign in" });
    const starts = screen.getAllByRole("link", { name: "Start an event" });

    for (const link of [signIn, ...starts]) {
      expect(link.getAttribute("href")).toBe("/login");
    }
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
