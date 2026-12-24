import { screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";

import { Route } from "@/routes/terms/index";

import { headMeta } from "../../head-meta";
import { renderWithRouter } from "../../render-with-router";

const TermsPage = Route.options.component as ComponentType;
const SINGAPORE_LAW = /laws of Singapore/u;
const OWN_RISK = /You use notcal at your own risk/u;
const PASSWORD = /password/iu;
const KEEP_TO_YOURSELF =
  /(?=[^.]*\bemail\b)(?=[^.]*\bsign-in codes?\b)[^.]*\bto yourself\b/iu;

describe("Terms of service", () => {
  it("names itself and the law it follows", async () => {
    renderWithRouter(<TermsPage />);

    await screen.findByRole("heading", { level: 1, name: "Terms of service" });
    screen.getByText(SINGAPORE_LAW);
  });

  it("puts the risk of using notcal on its user", async () => {
    renderWithRouter(<TermsPage />);

    await screen.findByText(OWN_RISK);
  });

  it("asks people to keep their email and sign-in codes, not a password, to themselves", async () => {
    const { container } = renderWithRouter(<TermsPage />);

    await screen.findByRole("heading", { level: 1, name: "Terms of service" });

    expect(container.textContent).toMatch(KEEP_TO_YOURSELF);
    expect(container.textContent).not.toMatch(PASSWORD);
  });

  it("points to the privacy policy", async () => {
    renderWithRouter(<TermsPage />);

    const links = await screen.findAllByRole("link", {
      name: "privacy policy",
    });

    expect(links[0]?.getAttribute("href")).toBe("/privacy");
  });

  it("tells search engines and link previews what it is and where it lives", async () => {
    const head = await Route.options.head?.({} as never);

    expect(headMeta(head?.meta)).toEqual({
      title: "Terms of service · notcal",
      "name=description":
        "The rules for using notcal, whether you run an event, sit on a panel or book a meeting.",
      "name=robots": "index, follow",
      "property=og:title": "Terms of service · notcal",
      "property=og:description":
        "The rules for using notcal, whether you run an event, sit on a panel or book a meeting.",
      "property=og:url": "https://bmc.test/terms",
    });
    expect(head?.links).toEqual([
      { rel: "canonical", href: "https://bmc.test/terms" },
    ]);
  });
});
