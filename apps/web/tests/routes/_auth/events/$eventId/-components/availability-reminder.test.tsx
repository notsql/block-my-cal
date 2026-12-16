import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AvailabilityReminder } from "@/routes/_auth/events/$eventId/-components/availability-reminder";

import { renderWithRouter } from "../../../../../render-with-router";
import { eventFixture } from "./event-fixture";

const { calls } = vi.hoisted(() => ({
  calls: { members: vi.fn(), blocks: vi.fn() },
}));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    eventMember: {
      list: {
        queryOptions: ({ input }: { input: unknown }) => ({
          queryKey: ["eventMember", "list", input],
          queryFn: () => calls.members(input),
        }),
      },
    },
    availabilityBlock: {
      list: {
        queryOptions: ({ input }: { input: unknown }) => ({
          queryKey: ["availabilityBlock", "list", input],
          queryFn: () => calls.blocks(input),
        }),
      },
    },
  },
}));

const EVENT_ID = "evt_01jh0000000000000000000000";
const MEMBER_ID = "mbr_01jh0000000000000000000001";
const USER_ID = "user_1";

const member = (role: "host" | "organiser") => ({
  id: MEMBER_ID,
  eventId: EVENT_ID,
  userId: USER_ID,
  email: "host@example.com",
  role,
  status: "active",
  allTeams: false,
  teamIds: [],
  name: "Hana Host",
});

const renderReminder = (role: "host" | "organiser") =>
  renderWithRouter(
    <AvailabilityReminder event={eventFixture({ role })} userId={USER_ID} />
  );

describe("AvailabilityReminder", () => {
  beforeEach(() => {
    calls.members.mockReset().mockResolvedValue([member("host")]);
    calls.blocks.mockReset().mockResolvedValue([]);
  });

  it("asks a host with no availability to set it", async () => {
    renderReminder("host");

    const link = await screen.findByRole("link", { name: "Set availability" });

    expect(link.getAttribute("href")).toBe(`/events/${EVENT_ID}/availability`);
    expect(calls.blocks).toHaveBeenCalledWith({
      eventId: EVENT_ID,
      owner: { memberId: MEMBER_ID },
    });
  });

  it("says nothing once the host has marked time free", async () => {
    calls.blocks.mockResolvedValue([
      {
        id: "blk_1",
        startsAt: new Date("2027-01-09T01:00:00Z"),
        endsAt: new Date("2027-01-09T02:00:00Z"),
      },
    ]);

    renderReminder("host");

    await waitFor(() => {
      expect(calls.blocks).toHaveBeenCalled();
    });
    expect(screen.queryByRole("link", { name: "Set availability" })).toBe(null);
  });

  it("says nothing to an organiser, who is never booked", async () => {
    calls.members.mockResolvedValue([member("organiser")]);

    const { router } = renderReminder("organiser");

    // Nothing is fetched for an organiser, so nothing can arrive later to show.
    await waitFor(() => {
      expect(router.state.status).toBe("idle");
    });
    expect(calls.members).not.toHaveBeenCalled();
    expect(calls.blocks).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: "Set availability" })).toBe(null);
  });
});
