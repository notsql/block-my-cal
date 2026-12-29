import { fireEvent, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";

import { api, refusal, resetApi } from "./api-fake";
import { openApp } from "./open-app";
import { eventFixture } from "./routes/_auth/events/$eventId/-components/event-fixture";
import { signedInAs } from "./session-at-navigation";

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock("@/utils/orpc", async () => (await import("./api-fake")).apiFake);

vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: vi.fn(), useSession: vi.fn() },
}));

const ada = signedInAs("ada@example.com");
const EVENT = eventFixture();
const RESPONSES = `/events/${EVENT.id}/responses`;
const TRIES = 4;

const member = {
  acceptedAt: new Date("2027-01-01T00:00:00Z"),
  email: "ada@example.com",
  id: "mem_01jh0000000000000000000001",
  image: null,
  name: "Ada",
  role: "organiser",
  status: "active",
  teamIds: [],
  userId: "user-ada",
};

const held = () => Promise.withResolvers<unknown>();

beforeEach(() => {
  resetApi();
  vi.mocked(toast.error).mockReset();
  vi.mocked(authClient.getSession).mockReset().mockResolvedValue(ada);
  vi.mocked(authClient.useSession)
    .mockReset()
    .mockReturnValue({ ...(ada as object), isPending: false } as never);
  api("event.list").mockResolvedValue([EVENT]);
  api("event.get").mockResolvedValue(EVENT);
  api("eventMember.list").mockResolvedValue([member]);
});

describe("opening an event's responses", () => {
  it.each([
    {
      who: "an organiser of an event in person",
      event: eventFixture({ format: "in_person" }),
      loads: ["meeting.list", "meetingEdit.options", "room.list"],
      leaves: ["meeting.listMine"],
    },
    {
      who: "an organiser of an online event",
      event: EVENT,
      loads: ["meeting.list", "meetingEdit.options"],
      leaves: ["meeting.listMine", "room.list"],
    },
    {
      who: "a host",
      event: eventFixture({ format: "in_person", role: "host" }),
      loads: ["meeting.listMine"],
      leaves: ["meeting.list", "meetingEdit.options", "room.list"],
    },
  ])(
    "loads everything as early as it can, once, for $who",
    async ({ event, leaves, loads }) => {
      const eventAnswer = held();
      const teamsAnswer = held();
      api("event.get").mockReturnValue(eventAnswer.promise);
      api("team.list").mockReturnValue(teamsAnswer.promise);
      const atOnce = [
        "team.list",
        "guest.list",
        "form.get",
        "eventMember.list",
      ];

      const { queryClient } = openApp(RESPONSES);

      // Nothing waits for the event but what depends on it.
      await waitFor(() => {
        for (const procedure of atOnce) {
          expect(api(procedure), procedure).toHaveBeenCalledWith({
            eventId: EVENT.id,
          });
        }
      });
      for (const procedure of [...loads, ...leaves]) {
        expect(api(procedure), procedure).not.toHaveBeenCalled();
      }

      eventAnswer.resolve(event);

      // The teams have still not arrived, which holds up neither the page nor the rest.
      await screen.findByRole("heading", { level: 1, name: EVENT.name });
      await waitFor(() => {
        for (const procedure of loads) {
          expect(api(procedure), procedure).toHaveBeenCalledWith({
            eventId: EVENT.id,
          });
        }
        expect(api("availabilityBlock.list")).toHaveBeenCalledWith({
          eventId: EVENT.id,
          owner: { memberId: member.id },
        });
      });

      teamsAnswer.resolve([]);
      await screen.findByText("No responses yet");
      await waitFor(() => {
        expect(queryClient.isFetching()).toBe(0);
      });

      for (const procedure of [
        "event.get",
        "availabilityBlock.list",
        ...atOnce,
        ...loads,
      ]) {
        expect(api(procedure), procedure).toHaveBeenCalledOnce();
      }
      for (const procedure of leaves) {
        expect(api(procedure), procedure).not.toHaveBeenCalled();
      }
    }
  );

  it("tries a failed query again as before, then says so once", async () => {
    const eventAnswer = held();
    const teamsAnswer = held();
    api("event.get").mockReturnValue(eventAnswer.promise);
    api("team.list").mockImplementation(async () => await teamsAnswer.promise);
    const { queryClient } = openApp(RESPONSES);
    // Already asked for while the event is on its way.
    await waitFor(() => {
      expect(api("team.list")).toHaveBeenCalledOnce();
    });
    eventAnswer.resolve(EVENT);
    await screen.findByRole("heading", { level: 1, name: EVENT.name });

    teamsAnswer.reject(
      refusal("INTERNAL_SERVER_ERROR", "[team] Teams are down")
    );

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalled();
      expect(queryClient.isFetching()).toBe(0);
    });
    expect(api("team.list")).toHaveBeenCalledTimes(TRIES);
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(
      "Teams are down",
      expect.anything()
    );
  });
});

describe("hovering over a link to an event", () => {
  const down = refusal("INTERNAL_SERVER_ERROR", "[member] Members are down");

  const hover = async () => {
    const { queryClient } = openApp("/events");
    const link = await screen.findByRole("link", { name: EVENT.name });
    expect(api("event.get")).not.toHaveBeenCalled();

    fireEvent.mouseEnter(link);
    fireEvent.mouseOver(link);
    await waitFor(() => {
      expect(api("eventMember.list")).toHaveBeenCalled();
    });

    return { link, queryClient };
  };

  it("keeps a failure quiet, and the visit then loads as usual", async () => {
    api("event.get").mockRejectedValue(down);
    api("eventMember.list").mockRejectedValue(down);
    const { link, queryClient } = await hover();
    await waitFor(() => {
      expect(queryClient.isFetching()).toBe(0);
    });
    expect(toast.error).not.toHaveBeenCalled();
    api("event.get").mockResolvedValue(EVENT);
    api("eventMember.list").mockResolvedValue([member]);

    fireEvent.click(link);

    await screen.findByRole("heading", { level: 1, name: EVENT.name });
    await waitFor(() => {
      expect(api("availabilityBlock.list")).toHaveBeenCalled();
      expect(queryClient.isFetching()).toBe(0);
    });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("reports the failure once if the page was opened in the meantime", async () => {
    const answer = held();
    api("eventMember.list").mockImplementation(
      async () => await answer.promise
    );
    const { link, queryClient } = await hover();
    fireEvent.click(link);
    await screen.findByRole("heading", { level: 1, name: EVENT.name });

    answer.reject(down);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalled();
      expect(queryClient.isFetching()).toBe(0);
    });
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(
      "Members are down",
      expect.anything()
    );
  });
});
