import { screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";

import { Route } from "@/routes/terms/index";

import { renderWithRouter } from "../../render-with-router";

const TermsPage = Route.options.component as ComponentType;
const SINGAPORE_LAW = /laws of Singapore/u;
const OWN_RISK = /You use notcal at your own risk/u;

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

  it("points to the privacy policy", async () => {
    renderWithRouter(<TermsPage />);

    const links = await screen.findAllByRole("link", {
      name: "privacy policy",
    });

    expect(links[0]?.getAttribute("href")).toBe("/privacy");
  });
});
