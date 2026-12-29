import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { forgetAccount } from "@/lib/session";
import { Route as AccountPage } from "@/routes/_auth/account/index";
import { Route as ResponsesPage } from "@/routes/_auth/events/$eventId/responses/index";
import { Route as EventLayout } from "@/routes/_auth/events/$eventId/route";
import { Route as NewEventPage } from "@/routes/_auth/events/new/index";
import { Route as AuthLayout } from "@/routes/_auth/route";
import { Route as SettingsPage } from "@/routes/_auth/settings/index";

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

describe("opening a signed-in page before the session is known", () => {
  const EVENT_PAGE = `/events/${EVENT.id}`;
  const signedOut = { data: null, error: null } as never;
  const nameless = signedInAs("ada@example.com", "");

  // The first check waits for the test to answer it.
  const holdSession = () => {
    const session = held();
    vi.mocked(authClient.getSession).mockReturnValueOnce(
      session.promise as never
    );

    return session;
  };

  it.each([
    {
      address: "/events",
      asks: [["event.list", undefined]] as const,
      leaves: ["event.get", "eventMember.list"],
      shows: { role: "link" },
    },
    {
      address: RESPONSES,
      asks: [
        ["event.get", { eventId: EVENT.id }],
        ["eventMember.list", { eventId: EVENT.id }],
      ] as const,
      leaves: ["event.list", "team.list", "availabilityBlock.list"],
      shows: { level: 1, role: "heading" },
    },
  ])(
    "asks for the data of $address alongside the check, once, and shows it only after",
    async ({ address, asks, leaves, shows: { role, ...options } }) => {
      const session = holdSession();

      const { queryClient } = openApp(address);

      await waitFor(() => {
        for (const [procedure, input] of asks) {
          expect(api(procedure), procedure).toHaveBeenCalledWith(input);
        }
        // The data is in, and only the check is still out.
        expect(queryClient.isFetching()).toBe(1);
      });
      expect(document.body.textContent).not.toContain(EVENT.name);
      for (const procedure of leaves) {
        expect(api(procedure), procedure).not.toHaveBeenCalled();
      }

      session.resolve(ada);

      await screen.findByRole(role, { ...options, name: EVENT.name });
      await waitFor(() => {
        expect(queryClient.isFetching()).toBe(0);
      });
      for (const [procedure] of asks) {
        expect(api(procedure), procedure).toHaveBeenCalledOnce();
      }
      expect(authClient.getSession).toHaveBeenCalledOnce();
    }
  );

  it("asks early for an event, but not for the page that creates one", async () => {
    holdSession();
    openApp("/events/new");
    await waitFor(() => {
      expect(authClient.getSession).toHaveBeenCalledOnce();
    });
    expect(api("event.get")).not.toHaveBeenCalled();
    expect(api("eventMember.list")).not.toHaveBeenCalled();
    cleanup();

    holdSession();
    openApp(EVENT_PAGE);

    await waitFor(() => {
      expect(api("event.get")).toHaveBeenCalledExactlyOnceWith({
        eventId: EVENT.id,
      });
    });
  });

  it.each([
    {
      who: "somebody signed out",
      answer: signedOut,
      goesTo: "/login",
      search: {},
    },
    {
      who: "somebody without a name",
      answer: nameless,
      goesTo: "/welcome",
      search: { redirect: EVENT_PAGE },
    },
  ])(
    "sends $who to $goesTo without waiting for the data, and the next visit loads",
    async ({ answer, goesTo, search }) => {
      const unauthorized = refusal("UNAUTHORIZED", "[auth] Not signed in");
      const session = holdSession();
      vi.mocked(authClient.getSession).mockResolvedValue(answer);
      const eventAnswer = held();
      api("event.get").mockReturnValue(eventAnswer.promise);
      api("eventMember.list").mockRejectedValue(unauthorized);
      const { queryClient, router } = openApp(EVENT_PAGE);
      await waitFor(() => {
        expect(api("event.get")).toHaveBeenCalledOnce();
        expect(api("eventMember.list")).toHaveBeenCalledOnce();
      });

      session.resolve(answer);

      // One request has failed already, and the other is still out.
      await waitFor(() => {
        expect(router.state.location.pathname).toBe(goesTo);
        expect(router.state.status).toBe("idle");
      });
      expect(router.state.location.search).toEqual(search);

      await act(async () => {
        eventAnswer.reject(unauthorized);
        await eventAnswer.promise.catch(() => undefined);
      });
      await waitFor(() => {
        expect(queryClient.isFetching()).toBe(0);
      });
      expect(api("event.get")).toHaveBeenCalledOnce();
      expect(api("eventMember.list")).toHaveBeenCalledOnce();
      expect(toast.error).not.toHaveBeenCalled();

      // As signing in, or giving a name, does.
      forgetAccount(queryClient);
      vi.mocked(authClient.getSession).mockResolvedValue(ada);
      api("event.get").mockResolvedValue(EVENT);
      api("eventMember.list").mockResolvedValue([member]);
      await act(async () => {
        await router.navigate({ href: EVENT_PAGE });
      });

      await screen.findByRole("heading", { level: 1, name: EVENT.name });
      await waitFor(() => {
        expect(queryClient.isFetching()).toBe(0);
      });
      expect(toast.error).not.toHaveBeenCalled();
    }
  );

  it("reports an early failure to somebody signed in once, after the usual tries", async () => {
    const session = holdSession();
    api("event.list").mockRejectedValue(
      refusal("INTERNAL_SERVER_ERROR", "[event] Events are down")
    );
    const { queryClient } = openApp("/events");
    await waitFor(() => {
      expect(api("event.list")).toHaveBeenCalledOnce();
    });
    expect(toast.error).not.toHaveBeenCalled();

    session.resolve(ada);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalled();
      expect(queryClient.isFetching()).toBe(0);
    });
    expect(api("event.list")).toHaveBeenCalledTimes(TRIES);
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(
      "Events are down",
      expect.anything()
    );
  });

  it("never shows or caches an early answer for an account since forgotten", async () => {
    const adasEvent = eventFixture({ name: "Ada's event" });
    const gracesEvent = eventFixture({ name: "Grace's event" });
    const session = holdSession();
    const adasAnswer = held();
    api("event.list")
      .mockReturnValueOnce(adasAnswer.promise)
      .mockResolvedValue([gracesEvent]);
    const { queryClient, router } = openApp("/events");
    await waitFor(() => {
      expect(api("event.list")).toHaveBeenCalledOnce();
    });
    vi.mocked(authClient.getSession).mockResolvedValue(signedOut);
    session.resolve(signedOut);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/login");
      expect(router.state.status).toBe("idle");
    });

    // Grace signs in while Ada's answer is still on its way.
    forgetAccount(queryClient);
    vi.mocked(authClient.getSession).mockResolvedValue(
      signedInAs("grace@example.com", "Grace", true, { id: "user-grace" })
    );
    await act(async () => {
      await router.navigate({ to: "/events" });
    });
    await screen.findByRole("link", { name: gracesEvent.name });
    await act(async () => {
      adasAnswer.resolve([adasEvent]);
      await adasAnswer.promise;
    });

    await waitFor(() => {
      expect(queryClient.isFetching()).toBe(0);
    });
    const cached = queryClient
      .getQueryCache()
      .getAll()
      .map((query) => query.state.data);
    expect(JSON.stringify(cached)).not.toContain(adasEvent.name);
    expect(screen.queryByRole("link", { name: adasEvent.name })).toBeNull();
    expect(screen.queryByRole("link", { name: gracesEvent.name })).not.toBe(
      null
    );
  });
});

describe("the code of a signed-in page opened before the session is known", () => {
  const signedOut = { data: null, error: null } as never;
  const nameless = signedInAs("ada@example.com", "");

  const holdSession = () => {
    const session = held();
    vi.mocked(authClient.getSession).mockReturnValueOnce(
      session.promise as never
    );

    return session;
  };

  // The build splits each route's component off, and the router fetches it with `preload`. Tests
  // run unsplit, so this stands in for that fetch.
  const splitOff = (
    route: { options: object },
    fetchCode: () => Promise<unknown> = () => Promise.resolve()
  ) => {
    const options = route.options as { component: object };
    const { component } = options;
    const Page = component as (props: object) => unknown;
    const preload = vi.fn(fetchCode);
    const Split = Object.assign((props: object) => Page(props), {
      // As the router's own, it has nothing left to fetch once the code is there.
      preload: (): Promise<void> | undefined =>
        isThere
          ? undefined
          : preload().then(() => {
              isThere = true;
            }),
    });
    let isThere = false;
    options.component = Split;
    onTestFinished(() => {
      options.component = component;
    });

    return preload;
  };

  it.each([
    { address: "/events/new", routes: [AuthLayout, NewEventPage] },
    { address: "/account", routes: [AuthLayout, AccountPage] },
    { address: "/settings", routes: [AuthLayout, SettingsPage] },
    { address: RESPONSES, routes: [AuthLayout, EventLayout, ResponsesPage] },
  ])(
    "is asked for alongside the check, layouts included: $address",
    async ({ address, routes }) => {
      const fetches = routes.map((route) => splitOff(route));
      holdSession();

      openApp(address);

      await waitFor(() => {
        expect(authClient.getSession).toHaveBeenCalledOnce();
        for (const fetchCode of fetches) {
          expect(fetchCode).toHaveBeenCalled();
        }
      });
    }
  );

  it.each([
    { who: "somebody signed out", answer: signedOut, goesTo: "/login" },
    { who: "somebody without a name", answer: nameless, goesTo: "/welcome" },
  ])("never holds up sending $who to $goesTo", async ({ answer, goesTo }) => {
    const fetchCode = splitOff(NewEventPage, () => held().promise);
    const session = holdSession();
    vi.mocked(authClient.getSession).mockResolvedValue(answer);
    const { router } = openApp("/events/new");
    await waitFor(() => {
      expect(fetchCode).toHaveBeenCalled();
    });

    session.resolve(answer);

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(goesTo);
      expect(router.state.status).toBe("idle");
    });
  });

  // An unhandled rejection fails the whole run.
  it("fails early in silence, and is asked for again to show the page", async () => {
    const fetchCode = splitOff(AccountPage);
    fetchCode.mockRejectedValueOnce(new Error("Failed to fetch"));
    const session = holdSession();
    openApp("/account");
    await waitFor(() => {
      expect(fetchCode).toHaveBeenCalledOnce();
    });
    expect(screen.queryByRole("alert")).toBeNull();

    session.resolve(ada);

    await screen.findByRole("heading", { level: 1, name: "Account" });
    expect(fetchCode.mock.calls.length).toBeGreaterThan(1);
    expect(toast.error).not.toHaveBeenCalled();
  });
});
