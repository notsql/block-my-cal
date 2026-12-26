import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EventBar } from "@/routes/_auth/events/$eventId/-components/event-bar";

import { applyPhoneStyles } from "../../../../../phone-styles";
import { renderWithRouter } from "../../../../../render-with-router";
import { eventFixture } from "./event-fixture";

const { members } = vi.hoisted(() => ({ members: vi.fn() }));

vi.mock("@/components/user-menu", () => ({
  default: ({ compact = false }: { compact?: boolean }) => (
    <button type="button">
      {compact ? "Compact account menu" : "Full account menu"}
    </button>
  ),
}));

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
        key: () => ["team", "list"],
        queryOptions: () => ({ queryKey: ["team", "list"], queryFn: () => [] }),
      },
    },
    eventMember: {
      list: {
        key: () => ["eventMember", "list"],
        queryOptions: () => ({
          queryKey: ["eventMember", "list"],
          queryFn: () => members(),
        }),
      },
    },
    availabilityBlock: {
      list: {
        key: () => ["availabilityBlock", "list"],
        queryOptions: ({ input }: { input: unknown }) => ({
          queryKey: ["availabilityBlock", "list", input],
          queryFn: () => [],
        }),
      },
    },
  },
}));

describe("EventBar", () => {
  beforeEach(() => {
    members.mockReset().mockResolvedValue([]);
  });

  it("names the event in the bar, with a way back, sharing and collaborators", async () => {
    renderWithRouter(<EventBar event={eventFixture()} userId="usr_1" />);

    await screen.findByRole("heading", {
      level: 1,
      name: "Robotics Society Recruitment",
    });
    expect(
      screen.getByRole("link", { name: "My events" }).getAttribute("href")
    ).toBe("/events");
    screen.getByRole("button", { name: "Share" });
    screen.getByRole("button", { name: "Collaborators" });
    screen.getByRole("tab", { name: "Responses" });
    expect(screen.queryByRole("button", { name: "Event actions" })).toBeNull();
  });

  it("offers the compact account menu on a phone too", async () => {
    applyPhoneStyles();
    renderWithRouter(<EventBar event={eventFixture()} userId="usr_1" />);

    // Hidden elements have no role, so this also fails when the bar hides the menu.
    await screen.findByRole("button", { name: "Compact account menu" });
  });

  it("marks the availability tab for the signed-in host who has set none", async () => {
    members.mockResolvedValue([
      { id: "mbr_1", userId: "usr_1", role: "host", status: "active" },
    ]);

    renderWithRouter(
      <EventBar event={eventFixture({ role: "host" })} userId="usr_1" />
    );

    await screen.findByRole("tab", { name: "Availability, not set" });
  });
});
