import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProductGlimpse } from "@/routes/-components/product-glimpse";

describe("ProductGlimpse", () => {
  it("is a labelled picture of the product", () => {
    render(<ProductGlimpse />);

    screen.getByRole("figure", {
      name: "Sample of the organiser's drafts and a guest's booking page",
    });
  });

  it("says its people are made up", () => {
    render(<ProductGlimpse />);

    screen.getByText("Sample event. Names are made up.");
  });

  it("keeps its pretend controls out of the tab order", () => {
    render(<ProductGlimpse />);

    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
  });
});
