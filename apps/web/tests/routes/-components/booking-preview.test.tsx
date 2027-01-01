import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BookingPreview } from "@/routes/-components/booking-preview";

import { renderWithRouter } from "../../render-with-router";

const FIRST_QUARTER = /, \d{2}:00 to \d{2}:15$/u;
const INSTRUCTIONS = /Tap or drag across/u;

describe("BookingPreview", () => {
  it("is a labelled picture of a guest's booking page", async () => {
    renderWithRouter(<BookingPreview />);

    await screen.findByRole("figure", {
      name: "Sample of a guest's booking page",
    });
  });

  it("is drawn from the real booking page with a sample event", async () => {
    renderWithRouter(<BookingPreview />);

    await screen.findByText("Robotics Society Recruitment");
    const grid = screen.getByLabelText("Times you can meet");
    expect(within(grid).getAllByLabelText(FIRST_QUARTER)).not.toHaveLength(0);
  });

  it("shows the grid alone, without the booking page's instructions", async () => {
    renderWithRouter(<BookingPreview />);

    await screen.findByText("Robotics Society Recruitment");
    expect(screen.queryByText(INSTRUCTIONS)).toBeNull();
    expect(screen.queryByText("Your times")).toBeNull();
  });

  it("says its event is a sample", async () => {
    renderWithRouter(<BookingPreview />);

    await screen.findByText("Sample event. Names are made up.");
  });

  it("keeps its controls out of reach", async () => {
    renderWithRouter(<BookingPreview />);

    await screen.findByText("Robotics Society Recruitment");
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});
