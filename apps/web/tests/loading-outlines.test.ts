import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";

import { authClient } from "@/lib/auth-client";

import { api, resetApi } from "./api-fake";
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
const EVENT_PAGE = `/events/${EVENT.id}`;
const TAB_LABELS = ["Form", "Responses", "Availability", "Settings"];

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

const holdSession = () => {
  const session = held();
  vi.mocked(authClient.getSession).mockReturnValue(session.promise as never);

  return session;
};

const open = (address: string) =>
  openApp(address, { showsPendingAtOnce: true });

// The header of the pages outside an event is the one with the product's name.
const appHeader = () => screen.queryByRole("link", { name: "notcal" });

const expectOneOutline = (name: string) => {
  const regions = screen.getAllByRole("status");

  expect(regions).toHaveLength(1);
  expect(regions[0]?.getAttribute("aria-label")).toBe(name);
  expect(regions[0]?.getAttribute("aria-busy")).toBe("true");
};

const expectEventBarOutline = () => {
  expect(
    screen.getByRole("link", { name: "My events" }).getAttribute("href")
  ).toBe("/events");
  for (const label of TAB_LABELS) {
    expect(screen.getAllByText(label), label).not.toHaveLength(0);
    expect(screen.queryByRole("link", { name: label }), label).toBeNull();
  }
  expect(screen.queryByRole("tab")).toBeNull();
  expect(appHeader()).toBeNull();
};

beforeEach(() => {
  resetApi();
  vi.mocked(authClient.getSession).mockReset().mockResolvedValue(ada);
  vi.mocked(authClient.useSession)
    .mockReset()
    .mockReturnValue({ ...(ada as object), isPending: false } as never);
  api("event.list").mockResolvedValue([EVENT]);
  api("event.get").mockResolvedValue(EVENT);
  api("eventMember.list").mockResolvedValue([member]);
});

describe("while the session is checked", () => {
  it("outlines the events list under the app's header", async () => {
    holdSession();

    open("/events");

    await screen.findByRole("status", { name: "Loading events" });
    expectOneOutline("Loading events");
    expect(
      screen.queryByRole("heading", { level: 1, name: "My events" })
    ).not.toBeNull();
    expect(appHeader()).not.toBeNull();
  });

  it.each([
    { page: "form", heading: undefined },
    { page: "responses", heading: "Responses" },
    { page: "settings", heading: undefined },
  ])(
    "outlines an event's $page under the event's own bar",
    async ({ heading, page }) => {
      holdSession();

      open(`${EVENT_PAGE}/${page}`);

      await screen.findByRole("status", { name: "Loading event" });
      expectOneOutline("Loading event");
      expectEventBarOutline();
      if (heading !== undefined) {
        expect(screen.queryByRole("heading", { name: heading })).not.toBeNull();
      }
    }
  );

  it("keeps the general outline for a page without its own", async () => {
    holdSession();

    open("/account");

    await screen.findByRole("status", { name: "Loading page" });
    expectOneOutline("Loading page");
    expect(appHeader()).not.toBeNull();
  });

  it("holds the account menu's place with a skeleton, then shows the menu", async () => {
    const session = holdSession();
    open("/events");
    await screen.findByRole("status", { name: "Loading events" });

    const header = screen.getByRole("banner");
    expect(header.querySelector("[data-slot=skeleton]")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Ada" })).toBeNull();

    session.resolve(ada);

    const menu = await screen.findByRole("button", { name: "Ada" });
    expect(menu.getAttribute("aria-haspopup")).toBe("menu");
  });

  it("gives the way back to the events a tooltip only once the event is there", async () => {
    const hasTooltip = () =>
      screen.getByRole("link", { name: "My events" }).dataset.slot ===
      "tooltip-trigger";
    const session = holdSession();
    open(`${EVENT_PAGE}/responses`);
    await screen.findByRole("status", { name: "Loading event" });
    expect(hasTooltip()).toBe(false);

    session.resolve(ada);

    await screen.findByRole("heading", { level: 1, name: EVENT.name });
    expect(hasTooltip()).toBe(true);
  });

  // One prebuilt page is served for every event, so nothing in it may come from the address.
  it.each([
    {
      address: "/events/evt_one/form",
      alike: "/events/evt_two",
      unlike: "/events/evt_one/responses",
    },
    {
      address: "/events/evt_one/responses",
      alike: "/events/evt_two/responses?view=calendar",
      unlike: "/events/evt_one/responses/gst_one",
    },
    {
      address: "/events/evt_one/responses/gst_one",
      alike: "/events/evt_two/responses/gst_two",
      unlike: "/events/evt_one/form",
    },
    {
      address: "/events/evt_one/availability",
      alike: "/events/evt_two/availability",
      unlike: "/events/evt_one/settings",
    },
    {
      address: "/events/evt_one/settings",
      alike: "/events/evt_two/settings/general",
      unlike: "/events/evt_one/form",
    },
  ])(
    "outlines $address exactly as $alike, but not as $unlike",
    async ({ address, alike, unlike }) => {
      const outlineOf = async (page: string): Promise<string> => {
        holdSession();
        open(page);
        await screen.findByRole("status", { name: "Loading event" });
        const html = document.body.innerHTML;
        cleanup();

        // React numbers its IDs across everything a test file renders.
        return html.replaceAll(/_r_\w+_/gu, "id");
      };

      const outline = await outlineOf(address);

      expect(await outlineOf(alike)).toBe(outline);
      expect(await outlineOf(unlike)).not.toBe(outline);
    }
  );
});

describe("while the event is on its way", () => {
  // Every step the page goes through, as the visitor would see it.
  const watchSteps = () => {
    const steps = new Set<string>();
    const look = () => {
      const outline = screen.queryByRole("status", { name: "Loading event" });
      const shown = outline === null ? "no outline" : "the event's outline";
      steps.add(appHeader() === null ? shown : `${shown}, app header`);
    };
    const observer = new MutationObserver(look);
    look();
    observer.observe(document.body, { childList: true, subtree: true });
    onTestFinished(() => {
      observer.disconnect();
    });

    return steps;
  };

  it("keeps the outline from the session check until the event arrives", async () => {
    const session = holdSession();
    const event = held();
    api("event.get").mockReturnValue(event.promise);
    const { router } = open(`${EVENT_PAGE}/responses`);
    await screen.findByRole("status", { name: "Loading event" });
    const steps = watchSteps();

    session.resolve(ada);

    // Only asked for once the check has passed.
    await waitFor(() => {
      expect(api("availabilityBlock.list")).toHaveBeenCalled();
    });
    expectOneOutline("Loading event");
    expectEventBarOutline();
    expect([...steps]).toEqual(["the event's outline"]);

    await act(async () => {
      event.resolve(EVENT);
      await event.promise;
    });
    await screen.findByRole("heading", { level: 1, name: EVENT.name });
    await waitFor(() => {
      expect(router.state.status).toBe("idle");
    });
    expect(screen.queryByRole("status", { name: "Loading event" })).toBeNull();
    expect([...steps].join()).not.toContain("app header");
  });

  it("shows the same outline when the event is opened from the list", async () => {
    api("event.get").mockReturnValue(held().promise);
    open("/events");

    fireEvent.click(await screen.findByRole("link", { name: EVENT.name }));

    await screen.findByRole("status", { name: "Loading event" });
    expectOneOutline("Loading event");
    expectEventBarOutline();
  });
});
