import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { NotFoundPage } from "@/components/not-found-page";

import { renderWithRouter } from "../render-with-router";

describe("NotFoundPage", () => {
  it("says the page is missing and links home", async () => {
    renderWithRouter(<NotFoundPage />);

    await screen.findByRole("heading", { name: "Page not found" });
    const home = screen.getByRole("link", { name: "Go to the home page" });

    expect(home.getAttribute("href")).toBe("/");
  });
});
