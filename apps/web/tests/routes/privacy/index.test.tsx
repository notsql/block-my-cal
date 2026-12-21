import { screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";

import { Route } from "@/routes/privacy/index";

import { renderWithRouter } from "../../render-with-router";

const PrivacyPage = Route.options.component as ComponentType;
const UPDATED = /Last updated \d{2}\/\d{2}\/\d{4}/u;
const LIMITED_USE = /Limited Use requirements/u;

describe("Privacy policy", () => {
  it("names itself and when it last changed", async () => {
    renderWithRouter(<PrivacyPage />);

    await screen.findByRole("heading", { level: 1, name: "Privacy policy" });
    screen.getByText(UPDATED);
  });

  it("says how notcal uses Google user data", async () => {
    renderWithRouter(<PrivacyPage />);

    await screen.findByRole("heading", { name: "Google user data" });
    screen.getByText(LIMITED_USE);
  });

  it("lists every section in its contents", async () => {
    renderWithRouter(<PrivacyPage />);

    const contents = await screen.findByRole("navigation", {
      name: "On this page",
    });
    const sections = screen.getAllByRole("heading", { level: 2 });

    expect(contents.querySelectorAll("a")).toHaveLength(sections.length);
  });

  it("gives an address to write to", async () => {
    renderWithRouter(<PrivacyPage />);

    const links = await screen.findAllByRole("link", { name: "dev@notdns.me" });

    expect(links[0]?.getAttribute("href")).toBe("mailto:dev@notdns.me");
  });
});
