import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NewEventHeader } from "@/routes/_auth/events/new/-components/new-event-header";

import { renderWithRouter } from "../../../../../render-with-router";

describe("NewEventHeader", () => {
  it("leads back to My events", async () => {
    renderWithRouter(<NewEventHeader />);

    const back = await screen.findByRole("link", { name: "My events" });

    expect(back.getAttribute("href")).toBe("/events");
    screen.getByRole("heading", { level: 1, name: "Create an event" });
  });
});
