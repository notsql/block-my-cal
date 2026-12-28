import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import type { EventDetail } from "@/routes/_auth/events/$eventId/-components/event-detail";
import { VideoCalls } from "@/routes/_auth/events/$eventId/settings/connectors/-components/video-calls";

import { renderWithRouter } from "../../../../../../../render-with-router";
import { visibleText } from "../../../../../../../visible-text";
import { eventFixture } from "../../../-components/event-fixture";

const { list, unlink, update } = vi.hoisted(() => ({
  list: vi.fn(),
  unlink: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { linkSocial: vi.fn() },
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    connection: {
      unlink: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: unlink,
        }),
      },
      list: {
        key: () => ["connection", "list"],
        queryOptions: () => ({
          queryKey: ["connection", "list"],
          queryFn: list,
        }),
      },
    },
    event: {
      get: { key: () => ["event", "get"] },
      updateVideo: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: update,
        }),
      },
    },
  },
}));

const linked = (kind: string, brokenAt: Date | null = null) => ({
  kind,
  accountEmail: "alex@contoso.com",
  brokenAt,
  settings: {},
});
const MEET = /^Google Meet/u;
const TEAMS = /^Microsoft Teams/u;
const OWN_LINK = /^Your own link/u;
const NO_LINK = /^No link/u;
const ACCOUNT = /alex@contoso\.com/u;
const MEET_LINK = /Meet link/u;
const TEAMS_LINK = /Teams link/u;
const ABOVE = /\babove\b/u;
const BROKEN_AT = new Date("2027-01-10T00:00:00Z");
const SERVICES = [
  {
    title: "Google Meet",
    kind: "google-meet",
    opening: "Opening Google…",
    provider: "google",
    scope: "https://www.googleapis.com/auth/meetings.space.created",
    path: "meet",
    radio: MEET,
    stopped:
      /Google stopped accepting alex@contoso\.com, so new meetings are not getting Meet links\./u,
  },
  {
    title: "Microsoft Teams",
    kind: "microsoft-teams",
    opening: "Opening Microsoft…",
    provider: "microsoft",
    scope: "OnlineMeetings.ReadWrite",
    path: "teams",
    radio: TEAMS,
    stopped:
      /Microsoft stopped accepting alex@contoso\.com, so new meetings are not getting Teams links\./u,
  },
];
const ARROWS = ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"];
const FULL_LINK = /starting with https/u;
const IN_PERSON = "This event is in person";
const IN_PERSON_HINT =
  "In-person events have no video calls. Switch to Online or Hybrid to use them.";

const show = (overrides: Partial<EventDetail> = {}) =>
  renderWithRouter(<VideoCalls event={eventFixture(overrides)} />);

const choice = async (name: RegExp) =>
  await screen.findByRole("radio", { name });

const isPicked = async (name: RegExp) =>
  (await choice(name)).getAttribute("aria-checked") === "true";

// The four options, with whatever each one holds.
const joinOptions = async () =>
  within(await screen.findByRole("group", { name: "Where people join" }));

const openMenu = async (title: string) => {
  const options = await joinOptions();
  fireEvent.click(options.getByRole("button", { name: `${title} options` }));

  return within(await screen.findByRole("menu"));
};

const disconnect = async (title: string) => {
  const menu = await openMenu(title);
  fireEvent.click(menu.getByRole("menuitem", { name: "Disconnect" }));
};

const isOff = (element: HTMLElement) =>
  element.getAttribute("aria-disabled") === "true";

const isReachable = (element: HTMLElement) =>
  element.closest("[inert]") === null;

const reachableButtons = () =>
  screen.queryAllByRole("button", { hidden: true }).filter(isReachable);

const save = () => {
  fireEvent.click(screen.getByRole("button", { name: "Save video calls" }));
};

describe("VideoCalls", () => {
  beforeEach(() => {
    list.mockReset().mockResolvedValue([linked("google-meet")]);
    vi.mocked(authClient.linkSocial).mockReset();
    unlink.mockReset().mockResolvedValue(undefined);
    update.mockReset().mockResolvedValue(undefined);
    vi.mocked(toast.error).mockReset();
    vi.mocked(toast.success).mockReset();
  });

  it("offers only the calls a connected service can make", async () => {
    show();

    const meet = await choice(MEET);
    expect(meet.getAttribute("aria-checked")).toBe("true");
    expect(isOff(meet)).toBe(false);
    expect(isOff(await choice(TEAMS))).toBe(true);
    const options = await joinOptions();
    options.getByRole("button", { name: "Connect Microsoft Teams" });
  });

  it("connects services in the options themselves, not in a list of their own", async () => {
    list.mockResolvedValue([]);
    show();

    const options = await joinOptions();
    expect(options.getAllByRole("radio")).toHaveLength(4);
    for (const name of [MEET, TEAMS, OWN_LINK, NO_LINK]) {
      options.getByRole("radio", { name });
    }
    options.getByText(MEET_LINK);
    options.getByText(TEAMS_LINK);
    expect(options.queryByText(ABOVE)).toBeNull();
    expect(screen.queryByRole("list", { name: "Video services" })).toBeNull();
  });

  it("shows no link while the chosen service is not connected", async () => {
    list.mockResolvedValue([]);
    show();

    const none = await choice(NO_LINK);
    expect(none.getAttribute("aria-checked")).toBe("true");
  });

  it.each(SERVICES)(
    "connects $title from its option, without picking it or saving",
    async ({ opening, path, provider, radio, scope, title }) => {
      list.mockResolvedValue([]);
      show({ video: "custom", videoUrl: "https://zoom.us/j/123" });

      const options = await joinOptions();
      expect(isOff(await choice(radio))).toBe(true);
      fireEvent.click(
        options.getByRole("button", { name: `Connect ${title}` })
      );

      const waiting = await options.findByRole("button", { name: opening });
      expect(waiting).toHaveProperty("disabled", true);
      expect(visibleText(waiting)).toBe(opening);
      await waitFor(() => {
        expect(authClient.linkSocial).toHaveBeenCalledTimes(1);
      });
      const page = `${window.location.origin}/events/${eventFixture().id}/settings/connectors`;
      expect(vi.mocked(authClient.linkSocial).mock.calls[0]?.[0]).toEqual({
        provider,
        scopes: [scope],
        callbackURL: `${page}/${path}`,
        errorCallbackURL: page,
      });
      expect(await isPicked(OWN_LINK)).toBe(true);
      expect(update).not.toHaveBeenCalled();
    }
  );

  it.each(SERVICES)(
    "names the account $title is connected to and offers its options",
    async ({ kind, radio, title }) => {
      list.mockResolvedValue([linked(kind)]);
      show({ video: "none" });

      const options = await joinOptions();
      expect(isOff(await choice(radio))).toBe(false);
      options.getByText(ACCOUNT);
      options.getByRole("button", { name: `${title} options` });
      expect(
        screen.queryByRole("button", { name: `Connect ${title}` })
      ).toBeNull();
    }
  );

  it.each(SERVICES)(
    "disconnects $title from its menu, leaving the choice alone",
    async ({ kind, radio, title }) => {
      list.mockResolvedValue([linked(kind)]);
      show({ video: "custom", videoUrl: "https://zoom.us/j/123" });

      const menu = await openMenu(title);
      expect(unlink).not.toHaveBeenCalled();
      list.mockResolvedValue([]);
      fireEvent.click(menu.getByRole("menuitem", { name: "Disconnect" }));

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith(`${title} disconnected`);
      });
      expect(unlink.mock.calls[0]?.[0]).toEqual({
        eventId: eventFixture().id,
        kind,
      });
      await screen.findByRole("button", { name: `Connect ${title}` });
      expect(isOff(await choice(radio))).toBe(true);
      expect(await isPicked(OWN_LINK)).toBe(true);
      expect(update).not.toHaveBeenCalled();
    }
  );

  it("does not pick a connected service when its menu is opened or used", async () => {
    show({ video: "none" });

    await disconnect("Google Meet");

    await waitFor(() => {
      expect(unlink).toHaveBeenCalled();
    });
    expect(await isPicked(MEET)).toBe(false);
    expect(await isPicked(NO_LINK)).toBe(true);
  });

  it("shows no link, without saving it, once the chosen service is disconnected", async () => {
    show({ video: "google_meet" });
    expect(await isPicked(MEET)).toBe(true);

    list.mockResolvedValue([]);
    await disconnect("Google Meet");

    await waitFor(async () => {
      expect(await isPicked(NO_LINK)).toBe(true);
    });
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    ["[connection] Try again later", "Try again later"],
    [
      "",
      "We couldn't disconnect Google Meet. Check your connection and try again.",
    ],
  ])("says why when disconnecting fails with %j", async (message, shown) => {
    unlink.mockRejectedValue(new Error(message));
    show();

    await disconnect("Google Meet");

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(shown);
    });
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("offers each unconnected service one button that reads Connect", async () => {
    list.mockResolvedValue([]);
    show();

    const buttons = (await joinOptions()).getAllByRole("button");
    expect(buttons.map(visibleText)).toEqual(["Connect", "Connect"]);
  });

  it.each(SERVICES)(
    "asks to reconnect $title once it stops working",
    async ({ kind, radio, stopped, title }) => {
      list.mockResolvedValue([linked(kind, BROKEN_AT)]);
      show({ video: "none" });

      const options = await joinOptions();
      options.getByText("Needs reconnecting");
      options.getByText(stopped);
      expect(isOff(await choice(radio))).toBe(false);
      expect(
        visibleText(options.getByRole("button", { name: "Reconnect" }))
      ).toBe("Reconnect");
      expect(
        screen.queryByRole("button", { name: `Connect ${title}` })
      ).toBeNull();
      // Reconnect, the options menu, and the other service's Connect.
      expect(options.getAllByRole("button")).toHaveLength(3);
      const menu = await openMenu(title);
      menu.getByRole("menuitem", { name: "Disconnect" });
    }
  );

  it.each(SERVICES)(
    "reconnects $title from its option without picking it",
    async ({ kind, provider, title }) => {
      list.mockResolvedValue([linked(kind, BROKEN_AT)]);
      show({ video: "none" });

      const options = await joinOptions();
      fireEvent.click(options.getByRole("button", { name: "Reconnect" }));

      await waitFor(() => {
        expect(authClient.linkSocial).toHaveBeenCalled();
      });
      expect(
        vi.mocked(authClient.linkSocial).mock.calls[0]?.[0],
        title
      ).toMatchObject({ provider });
      expect(await isPicked(NO_LINK)).toBe(true);
      expect(update).not.toHaveBeenCalled();
    }
  );

  it.each(
    ["Connect Microsoft Teams", "Google Meet options"].flatMap((name) =>
      ARROWS.map((key) => ({ key, name }))
    )
  )("keeps the choice when $key is pressed on $name", async ({ key, name }) => {
    show({ video: "custom", videoUrl: "https://zoom.us/j/123" });

    const options = await joinOptions();
    const button = options.getByRole("button", { name });
    act(() => {
      button.focus();
    });
    // A radio group moves its choice just after the key press, so let that happen first.
    await act(async () => {
      fireEvent.keyDown(button, { key });
      await Promise.resolve();
    });

    // The options menu may have opened, which hides the radios from roles.
    const picked = options
      .getAllByRole("radio", { hidden: true })
      .filter((radio) => radio.getAttribute("aria-checked") === "true");
    expect(picked).toEqual([
      options.getByRole("radio", { hidden: true, name: OWN_LINK }),
    ]);
  });

  it("still moves between options with the arrow keys on a radio", async () => {
    show({ video: "custom", videoUrl: "https://zoom.us/j/123" });

    const custom = await choice(OWN_LINK);
    act(() => {
      custom.focus();
    });
    fireEvent.keyDown(custom, { key: "ArrowDown" });

    await waitFor(async () => {
      expect(await isPicked(NO_LINK)).toBe(true);
    });
  });

  it.each([
    ["not connected", []],
    ["connected", SERVICES.map(({ kind }) => linked(kind))],
    ["broken", SERVICES.map(({ kind }) => linked(kind, BROKEN_AT))],
  ])(
    "keeps every button outside the labels while services are %s",
    async (_state, connections) => {
      list.mockResolvedValue(connections);
      show();

      const buttons = (await joinOptions()).getAllByRole("button");
      expect(buttons.filter((button) => button.closest("label"))).toEqual([]);
    }
  );

  it("still offers the Meet links Google Calendar makes", async () => {
    list.mockResolvedValue([linked("google-calendar")]);
    show({ video: "none" });

    const options = await joinOptions();
    expect(isOff(await choice(MEET))).toBe(false);
    options.getByText("Google Calendar makes each meeting's link.");

    fireEvent.click(
      options.getByRole("button", { name: "Connect Google Meet" })
    );
    await options.findByRole("button", { name: "Opening Google…" });
    expect(await isPicked(MEET)).toBe(false);
    expect(await isPicked(NO_LINK)).toBe(true);
  });

  it("saves the organiser's own link", async () => {
    show();

    fireEvent.click(await choice(OWN_LINK));
    fireEvent.change(
      await screen.findByRole("textbox", { name: "Meeting link" }),
      { target: { value: " https://zoom.us/j/123 " } }
    );
    save();

    await waitFor(() => {
      expect(update).toHaveBeenCalled();
    });
    expect(update.mock.calls[0]?.[0]).toEqual({
      eventId: eventFixture().id,
      video: "custom",
      videoUrl: "https://zoom.us/j/123",
    });
  });

  it("asks for a full link before saving", async () => {
    show();

    fireEvent.click(await choice(OWN_LINK));
    fireEvent.change(
      await screen.findByRole("textbox", { name: "Meeting link" }),
      { target: { value: "zoom.us/j/123" } }
    );
    save();

    await screen.findByText(FULL_LINK);
    expect(update).not.toHaveBeenCalled();
  });

  it("covers the options of an in-person event with a notice that says why", async () => {
    let load: (connections: object[]) => void = () => undefined;
    list.mockReturnValue(
      new Promise((resolve) => {
        load = resolve;
      })
    );
    show({ format: "in_person" });

    const heading = await screen.findByRole("heading", { name: "Video calls" });
    expect(isReachable(heading)).toBe(true);
    expect(screen.queryByText(IN_PERSON)).toBeNull();

    load([]);

    const title = await screen.findByText(IN_PERSON);
    const hint = screen.getByText(IN_PERSON_HINT);
    const link = screen.getByRole("link", { name: "Change the format" });
    expect([heading, title, hint, link].every(isReachable)).toBe(true);
    expect(link.getAttribute("href")).toBe(
      `/events/${eventFixture().id}/settings/interviews`
    );
    const radios = screen.getAllByRole("radio", { hidden: true });
    // Each option also has a hidden native input, which has no role of its own.
    expect(radios.filter((radio) => radio.hasAttribute("role"))).toHaveLength(
      4
    );
    expect(radios.filter(isReachable)).toEqual([]);
    screen.getByRole("button", { hidden: true, name: "Save video calls" });
    // Nothing is connected, so there is nothing to disconnect either.
    expect(reachableButtons()).toEqual([]);
  });

  it.each(SERVICES)(
    "still lets an in-person event disconnect $title, working or broken",
    async ({ kind, title }) => {
      list.mockResolvedValue([linked(kind)]);
      const { unmount } = show({ format: "in_person" });
      await screen.findByText(IN_PERSON);
      expect(reachableButtons()).toEqual([
        screen.getByRole("button", { name: `Disconnect ${title}` }),
      ]);
      unmount();

      list.mockResolvedValue([linked(kind, BROKEN_AT)]);
      show({ format: "in_person" });
      await screen.findByText(IN_PERSON);
      const button = screen.getByRole("button", {
        name: `Disconnect ${title}`,
      });
      expect(reachableButtons()).toEqual([button]);
      fireEvent.click(button);

      await waitFor(() => {
        expect(unlink).toHaveBeenCalled();
      });
      expect(unlink.mock.calls[0]?.[0]).toEqual({
        eventId: eventFixture().id,
        kind,
      });
    }
  );

  it("shows nothing for hosts", async () => {
    const { container, router } = show({ role: "host" });
    await router.load();

    expect(container.textContent).toBe("");
  });
});
