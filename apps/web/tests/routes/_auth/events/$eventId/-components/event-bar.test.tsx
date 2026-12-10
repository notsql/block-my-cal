import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { EventBar } from "@/routes/_auth/events/$eventId/-components/event-bar";

import { renderWithRouter } from "../../../../../render-with-router";
import { eventFixture } from "./event-fixture";

vi.mock("@/components/user-menu", () => ({ default: () => null }));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      open: { mutationOptions: (options: object) => options },
      close: { mutationOptions: (options: object) => options },
      delete: { mutationOptions: (options: object) => options },
      get: { key: () => ["event", "get"] },
      list: { key: () => ["event", "list"] },
    },
    team: {
      list: {
        queryOptions: () => ({ queryKey: ["team", "list"], queryFn: () => [] }),
      },
    },
    eventMember: {
      list: {
        queryOptions: () => ({
          queryKey: ["eventMember", "list"],
          queryFn: () => [],
        }),
      },
    },
  },
}));

describe("EventBar", () => {
  it("names the event in the bar, with a way back and its actions", async () => {
    renderWithRouter(<EventBar event={eventFixture()} />);

    await screen.findByRole("heading", {
      level: 1,
      name: "Robotics Society Recruitment",
    });
    expect(
      screen.getByRole("link", { name: "My events" }).getAttribute("href")
    ).toBe("/events");
    screen.getByRole("button", { name: "Event actions" });
    screen.getByRole("tab", { name: "Overview" });
  });

  it("keeps opening and closing bookings in the actions menu only", async () => {
    renderWithRouter(<EventBar event={eventFixture({ status: "closed" })} />);

    await screen.findByRole("button", { name: "Event actions" });
    expect(
      screen.queryByRole("button", { name: "Reopen bookings" })
    ).toBeNull();
  });
});
