import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { EventOverview } from "@/routes/_auth/events/$eventId/-components/event-overview";

import { renderWithRouter } from "../../../../../render-with-router";
import { eventFixture } from "./event-fixture";

const { list } = vi.hoisted(() => ({
  list: (key: string) => ({
    queryOptions: () => ({ queryKey: [key], queryFn: () => [] }),
  }),
}));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    team: { list: list("teams") },
    eventMember: { list: list("members") },
  },
}));

describe("EventOverview", () => {
  it("puts the setup checklist before the booking link on a draft", async () => {
    renderWithRouter(
      <EventOverview event={eventFixture({ status: "draft" })} />
    );

    await screen.findByRole("heading", { name: "Get ready to open" });
    const page = document.body.textContent ?? "";

    expect(page.indexOf("Get ready to open")).toBeLessThan(
      page.indexOf("Booking link")
    );
  });
});
