import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SiteFooter } from "@/components/site-footer";

import { renderWithRouter } from "../render-with-router";

describe("SiteFooter", () => {
  it("links to the privacy policy and terms", async () => {
    renderWithRouter(<SiteFooter />);

    const privacy = await screen.findByRole("link", { name: "Privacy" });
    const terms = screen.getByRole("link", { name: "Terms" });

    expect(privacy.getAttribute("href")).toBe("/privacy");
    expect(terms.getAttribute("href")).toBe("/terms");
  });
});
