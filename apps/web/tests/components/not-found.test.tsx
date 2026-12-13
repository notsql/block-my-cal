import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { NotFound } from "@/components/not-found";

import { renderWithRouter } from "../render-with-router";

describe("NotFound", () => {
  it("says the page is missing and links home", async () => {
    renderWithRouter(<NotFound />);

    await screen.findByRole("heading", { name: "Page not found" });
    const home = screen.getByRole("link", { name: "Go to the home page" });

    expect(home.getAttribute("href")).toBe("/");
  });

  it("sits inside the page around it rather than drawing its own", async () => {
    renderWithRouter(<NotFound />);

    await screen.findByRole("heading", { name: "Page not found" });
    expect(screen.queryByRole("main")).toBeNull();
    expect(screen.queryByRole("banner")).toBeNull();
  });
});
