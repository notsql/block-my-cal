import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import type { EventDetail } from "@/routes/_auth/events/$eventId/-components/event-detail";
import { VideoCalls } from "@/routes/_auth/events/$eventId/settings/connectors/-components/video-calls";

import { renderWithRouter } from "../../../../../../../render-with-router";
import { eventFixture } from "../../../-components/event-fixture";

const { list, update } = vi.hoisted(() => ({
  list: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { linkSocial: vi.fn() },
}));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    connection: {
      unlink: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: vi.fn(),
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

const linked = (kind: string) => ({
  kind,
  accountEmail: "alex@contoso.com",
  brokenAt: null,
  settings: {},
});
const MEET = /^Google Meet/u;
const TEAMS = /^Microsoft Teams/u;
const OWN_LINK = /^Your own link/u;
const NO_LINK = /^No link/u;
const FULL_LINK = /starting with https/u;

const show = (overrides: Partial<EventDetail> = {}) =>
  renderWithRouter(<VideoCalls event={eventFixture(overrides)} />);

const choice = async (name: RegExp) =>
  await screen.findByRole("radio", { name });

const isOff = (element: HTMLElement) =>
  element.getAttribute("aria-disabled") === "true";

const save = () => {
  fireEvent.click(screen.getByRole("button", { name: "Save video calls" }));
};

describe("VideoCalls", () => {
  beforeEach(() => {
    list.mockReset().mockResolvedValue([linked("google-meet")]);
    vi.mocked(authClient.linkSocial).mockReset();
    update.mockReset().mockResolvedValue(undefined);
  });

  it("offers only the calls a connected service can make", async () => {
    show();

    const meet = await choice(MEET);
    expect(meet.getAttribute("aria-checked")).toBe("true");
    expect(isOff(meet)).toBe(false);
    expect(isOff(await choice(TEAMS))).toBe(true);
    screen.getByText("Connect Microsoft Teams above first.");
  });

  it("shows no link while the chosen service is not connected", async () => {
    list.mockResolvedValue([]);
    show();

    const none = await choice(NO_LINK);
    expect(none.getAttribute("aria-checked")).toBe("true");
  });

  it.each([
    [
      "Google Meet",
      "google",
      "https://www.googleapis.com/auth/meetings.space.created",
      "meet",
    ],
    ["Microsoft Teams", "microsoft", "OnlineMeetings.ReadWrite", "teams"],
  ])(
    "connects %s on its own, asking for no calendar",
    async (title, provider, scope, path) => {
      list.mockResolvedValue([]);
      show();

      fireEvent.click(
        await screen.findByRole("button", { name: `Connect ${title}` })
      );

      await waitFor(() => {
        expect(authClient.linkSocial).toHaveBeenCalled();
      });
      expect(vi.mocked(authClient.linkSocial).mock.calls[0]?.[0]).toMatchObject(
        {
          provider,
          scopes: [scope],
          callbackURL: `${window.location.origin}/events/${eventFixture().id}/settings/connectors/${path}`,
        }
      );
    }
  );

  it("still offers the Meet links Google Calendar makes", async () => {
    list.mockResolvedValue([linked("google-calendar")]);
    show();

    expect(isOff(await choice(MEET))).toBe(false);
    screen.getByText("Google Calendar makes each meeting's link.");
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

  it("greys everything out for an in-person event and says why", async () => {
    list.mockResolvedValue([]);
    show({ format: "in_person" });

    await choice(MEET);
    for (const radio of screen.getAllByRole("radio")) {
      expect(isOff(radio)).toBe(true);
    }
    for (const name of ["Connect Google Meet", "Connect Microsoft Teams"]) {
      expect(
        screen.getByRole<HTMLButtonElement>("button", { name }).disabled
      ).toBe(true);
    }
    expect(
      screen
        .getByRole("link", { name: "Change the format" })
        .getAttribute("href")
    ).toBe(`/events/${eventFixture().id}/settings/general`);
  });

  it("still lets an in-person event disconnect a service", async () => {
    show({ format: "in_person" });

    await screen.findByRole("button", { name: "Google Meet options" });
  });

  it("shows nothing for hosts", async () => {
    const { container, router } = show({ role: "host" });
    await router.load();

    expect(container.textContent).toBe("");
  });
});
