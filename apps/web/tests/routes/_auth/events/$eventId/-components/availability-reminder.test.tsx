import { screen } from "@testing-library/react";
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
const OTHER_EVENT_ID = "evt_01jh0000000000000000000009";
const MEMBER_ID = "mbr_01jh0000000000000000000001";
const OTHER_MEMBER_ID = "mbr_01jh0000000000000000000002";
const USER_ID = "user_1";

type Role = "host" | "organiser";

const member = (id: string, userId: string, role: Role) => ({
  id,
  eventId: EVENT_ID,
  userId,
  email: `${userId}@example.com`,
  role,
  status: "active",
  allTeams: false,
  teamIds: [],
  name: "Hana Host",
});

const block = {
  id: "blk_1",
  startsAt: new Date("2027-01-09T01:00:00Z"),
  endsAt: new Date("2027-01-09T02:00:00Z"),
};

// Someone else comes first, so taking any member but the user's own is wrong.
const membersWithOwn = (role: Role) => [
  member(OTHER_MEMBER_ID, "user_2", "host"),
  member(MEMBER_ID, USER_ID, role),
];

describe("AvailabilityReminder", () => {
  beforeEach(() => {
    calls.members.mockReset();
    calls.blocks.mockReset().mockResolvedValue([]);
  });

  it.each(["host", "organiser"] as const)(
    "asks a member with no availability to set it, as %s",
    async (role) => {
      calls.members.mockResolvedValue(membersWithOwn(role));

      renderWithRouter(
        <AvailabilityReminder event={eventFixture({ role })} userId={USER_ID} />
      );

      const link = await screen.findByRole("link", {
        name: "Set availability",
      });

      expect(link.getAttribute("href")).toBe(
        `/events/${EVENT_ID}/availability`
      );
      expect(calls.blocks.mock.calls).toEqual([
        [{ eventId: EVENT_ID, owner: { memberId: MEMBER_ID } }],
      ]);
    }
  );

  it.each(["host", "organiser"] as const)(
    "says nothing about an event where the member has marked time free, as %s",
    async (role) => {
      calls.members.mockResolvedValue(membersWithOwn(role));
      calls.blocks.mockImplementation(({ eventId }: { eventId: string }) =>
        Promise.resolve(eventId === EVENT_ID ? [block] : [])
      );

      renderWithRouter(
        <>
          <AvailabilityReminder
            event={eventFixture({ role })}
            userId={USER_ID}
          />
          <AvailabilityReminder
            event={eventFixture({ id: OTHER_EVENT_ID, role })}
            userId={USER_ID}
          />
        </>
      );

      // Once the other event's reminder shows, this one's would have too.
      await screen.findAllByRole("link", { name: "Set availability" });

      expect(
        screen
          .getAllByRole("link", { name: "Set availability" })
          .map((link) => link.getAttribute("href"))
      ).toEqual([`/events/${OTHER_EVENT_ID}/availability`]);
      expect(calls.blocks).toHaveBeenCalledWith({
        eventId: EVENT_ID,
        owner: { memberId: MEMBER_ID },
      });
    }
  );

  it.each(["host", "organiser"] as const)(
    "says nothing and fetches no blocks when the user is not among the members, as %s",
    async (role) => {
      calls.members.mockImplementation(({ eventId }: { eventId: string }) =>
        Promise.resolve(
          eventId === EVENT_ID
            ? [member(OTHER_MEMBER_ID, "user_2", role)]
            : membersWithOwn(role)
        )
      );

      renderWithRouter(
        <>
          <AvailabilityReminder
            event={eventFixture({ role })}
            userId={USER_ID}
          />
          <AvailabilityReminder
            event={eventFixture({ id: OTHER_EVENT_ID, role })}
            userId={USER_ID}
          />
        </>
      );

      await screen.findAllByRole("link", { name: "Set availability" });

      expect(
        screen
          .getAllByRole("link", { name: "Set availability" })
          .map((link) => link.getAttribute("href"))
      ).toEqual([`/events/${OTHER_EVENT_ID}/availability`]);
      expect(calls.blocks.mock.calls).toEqual([
        [{ eventId: OTHER_EVENT_ID, owner: { memberId: MEMBER_ID } }],
      ]);
    }
  );
});
