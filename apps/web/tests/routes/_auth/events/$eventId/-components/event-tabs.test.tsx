import { QueryClient } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EventTabs } from "@/routes/_auth/events/$eventId/-components/event-tabs";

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
const NOT_SET = "Availability, not set";

const member = (
  id: string,
  userId: string,
  role: "host" | "organiser" = "host"
) => ({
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

const hostEvent = eventFixture({ role: "host" });

const renderHostTabs = (path = `/events/${EVENT_ID}`) => {
  const queryClient = new QueryClient();
  renderWithRouter(
    <EventTabs event={hostEvent} userId={USER_ID} />,
    path,
    queryClient
  );

  return queryClient;
};

describe("EventTabs", () => {
  beforeEach(() => {
    // Someone else comes first, so taking any member but the user's own is wrong.
    calls.members
      .mockReset()
      .mockResolvedValue([
        member(OTHER_MEMBER_ID, "user_2"),
        member(MEMBER_ID, USER_ID),
      ]);
    calls.blocks.mockReset().mockResolvedValue([]);
  });

  it("splits the event into its form, responses, availability and settings", async () => {
    calls.blocks.mockResolvedValue([block]);

    renderWithRouter(<EventTabs event={eventFixture()} userId={USER_ID} />);

    await screen.findByRole("tab", { name: "Responses" });
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Form",
      "Responses",
      "Availability",
      "Settings",
    ]);
    expect(screen.getByRole("tab", { name: "Form" }).getAttribute("href")).toBe(
      `/events/${EVENT_ID}/form`
    );
    expect(
      screen.getByRole("tab", { name: "Responses" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/responses`);
    expect(
      screen.getByRole("tab", { name: "Availability" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/availability`);
    expect(
      screen.getByRole("tab", { name: "Settings" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/settings`);
  });

  it("keeps settings selected on its teams and rooms pages", async () => {
    renderWithRouter(
      <EventTabs event={eventFixture()} userId={USER_ID} />,
      `/events/${EVENT_ID}/settings/teams`
    );

    const settings = await screen.findByRole("tab", { name: "Settings" });

    expect(settings.getAttribute("aria-selected")).toBe("true");
  });

  it.each([
    { current: "Form", path: `/events/${EVENT_ID}/form` },
    { current: "Responses", path: `/events/${EVENT_ID}/responses` },
    { current: NOT_SET, path: `/events/${EVENT_ID}/availability` },
    { current: "Settings", path: `/events/${EVENT_ID}/settings` },
  ])(
    "marks only availability for a host with none set, on $path",
    async ({ current, path }) => {
      renderHostTabs(path);

      const availability = await screen.findByRole("tab", { name: NOT_SET });

      expect(screen.getAllByRole("tab")).toEqual([
        screen.getByRole("tab", { name: "Form" }),
        screen.getByRole("tab", { name: "Responses" }),
        availability,
        screen.getByRole("tab", { name: "Settings" }),
      ]);
      expect(
        screen.getAllByRole("tab").map((tab) => tab.getAttribute("href"))
      ).toEqual([
        `/events/${EVENT_ID}/form`,
        `/events/${EVENT_ID}/responses`,
        `/events/${EVENT_ID}/availability`,
        `/events/${EVENT_ID}/settings`,
      ]);
      expect(
        screen.getByRole("tab", { name: current }).getAttribute("aria-selected")
      ).toBe("true");
      expect(calls.members).toHaveBeenCalledWith({ eventId: EVENT_ID });
      expect(calls.blocks).toHaveBeenCalledWith({
        eventId: EVENT_ID,
        owner: { memberId: MEMBER_ID },
      });
    }
  );

  it("drops the mark without a reload once the host's blocks are refreshed", async () => {
    const queryClient = renderHostTabs();
    await screen.findByRole("tab", { name: NOT_SET });

    calls.blocks.mockResolvedValue([block]);
    await queryClient.invalidateQueries({
      queryKey: ["availabilityBlock", "list"],
    });

    await screen.findByRole("tab", { name: "Availability" });
  });

  it("marks only the event where the host has no blocks", async () => {
    calls.blocks.mockImplementation(({ eventId }: { eventId: string }) =>
      Promise.resolve(eventId === EVENT_ID ? [block] : [])
    );

    renderWithRouter(
      <>
        <EventTabs event={hostEvent} userId={USER_ID} />
        <EventTabs
          event={eventFixture({ id: OTHER_EVENT_ID, role: "host" })}
          userId={USER_ID}
        />
      </>
    );

    const marked = await screen.findByRole("tab", { name: NOT_SET });

    expect(marked.getAttribute("href")).toBe(
      `/events/${OTHER_EVENT_ID}/availability`
    );
    expect(
      screen.getByRole("tab", { name: "Availability" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/availability`);
  });

  it.each([
    { list: "members", answer: [member(MEMBER_ID, USER_ID)] },
    { list: "blocks", answer: [] },
  ] as const)(
    "waits for the $list to load before marking availability",
    async ({ list, answer }) => {
      const pending = Promise.withResolvers<unknown>();
      calls[list].mockReturnValue(pending.promise);

      renderHostTabs();

      await waitFor(() => {
        expect(calls[list]).toHaveBeenCalled();
      });
      screen.getByRole("tab", { name: "Availability" });

      pending.resolve(answer);
      await screen.findByRole("tab", { name: NOT_SET });
    }
  );

  it.each(["members", "blocks"] as const)(
    "leaves availability unmarked when the %s fail to load",
    async (list) => {
      const loadsLater = Promise.withResolvers<unknown>();
      const answer = list === "members" ? [member(MEMBER_ID, USER_ID)] : [];
      calls[list].mockImplementation(({ eventId }: { eventId: string }) =>
        eventId === EVENT_ID
          ? Promise.reject(new Error("Refused"))
          : loadsLater.promise
      );
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });

      renderWithRouter(
        <>
          <EventTabs event={hostEvent} userId={USER_ID} />
          <EventTabs
            event={eventFixture({ id: OTHER_EVENT_ID, role: "host" })}
            userId={USER_ID}
          />
        </>,
        "/",
        queryClient
      );
      await waitFor(() => {
        expect(
          queryClient
            .getQueryCache()
            .getAll()
            .some((query) => query.state.status === "error")
        ).toBe(true);
      });
      // The other event is marked after the failure, so the failure has rendered by then.
      loadsLater.resolve(answer);
      const marked = await screen.findByRole("tab", { name: NOT_SET });

      expect(marked.getAttribute("href")).toBe(
        `/events/${OTHER_EVENT_ID}/availability`
      );
      expect(
        screen.getByRole("tab", { name: "Availability" }).getAttribute("href")
      ).toBe(`/events/${EVENT_ID}/availability`);
    }
  );

  it("marks availability for an organiser with none set", async () => {
    calls.members.mockResolvedValue([
      member(OTHER_MEMBER_ID, "user_2"),
      member(MEMBER_ID, USER_ID, "organiser"),
    ]);

    renderWithRouter(
      <EventTabs event={eventFixture({ role: "organiser" })} userId={USER_ID} />
    );

    const marked = await screen.findByRole("tab", { name: NOT_SET });

    expect(marked.getAttribute("href")).toBe(
      `/events/${EVENT_ID}/availability`
    );
    expect(calls.blocks.mock.calls).toEqual([
      [{ eventId: EVENT_ID, owner: { memberId: MEMBER_ID } }],
    ]);
  });

  it("leaves availability unmarked for an organiser who has set some", async () => {
    calls.members.mockResolvedValue([
      member(OTHER_MEMBER_ID, "user_2"),
      member(MEMBER_ID, USER_ID, "organiser"),
    ]);
    calls.blocks.mockImplementation(({ eventId }: { eventId: string }) =>
      Promise.resolve(eventId === EVENT_ID ? [block] : [])
    );

    renderWithRouter(
      <>
        <EventTabs
          event={eventFixture({ role: "organiser" })}
          userId={USER_ID}
        />
        <EventTabs
          event={eventFixture({ id: OTHER_EVENT_ID, role: "organiser" })}
          userId={USER_ID}
        />
      </>
    );

    // Once the other event's tab is marked, this one's would have been too.
    const marked = await screen.findByRole("tab", { name: NOT_SET });

    expect(marked.getAttribute("href")).toBe(
      `/events/${OTHER_EVENT_ID}/availability`
    );
    expect(
      screen.getByRole("tab", { name: "Availability" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/availability`);
    expect(calls.blocks).toHaveBeenCalledWith({
      eventId: EVENT_ID,
      owner: { memberId: MEMBER_ID },
    });
  });

  it.each(["host", "organiser"] as const)(
    "neither marks nor fetches blocks when the user is missing from the members, as %s",
    async (role) => {
      calls.members.mockResolvedValue([
        member(OTHER_MEMBER_ID, "user_2"),
        member(MEMBER_ID, USER_ID, role),
      ]);
      const event = eventFixture({ role });

      renderWithRouter(
        <>
          <EventTabs event={event} userId="user_unknown" />
          <EventTabs event={event} userId={USER_ID} />
        </>
      );

      await screen.findByRole("tab", { name: NOT_SET });

      screen.getByRole("tab", { name: "Availability" });
      expect(calls.blocks.mock.calls).toEqual([
        [{ eventId: EVENT_ID, owner: { memberId: MEMBER_ID } }],
      ]);
    }
  );
});
