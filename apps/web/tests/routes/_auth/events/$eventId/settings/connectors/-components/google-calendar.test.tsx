import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { GoogleCalendar } from "@/routes/_auth/events/$eventId/settings/connectors/-components/google-calendar";

import { renderWithRouter } from "../../../../../../../render-with-router";
import { eventFixture } from "../../../-components/event-fixture";

const STOPPED_ACCEPTING = /Google stopped accepting alex\.work@gmail\.com/u;
const CONNECTED_TO = /Connected to alex\.work@gmail\.com\./u;

const openOptions = async (): Promise<HTMLElement> => {
  fireEvent.click(
    await screen.findByRole("button", { name: "Google Calendar options" })
  );

  return await screen.findByRole("menu");
};

const { list, unlink } = vi.hoisted(() => ({
  list: vi.fn(),
  unlink: vi.fn(),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { linkSocial: vi.fn() },
}));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    connection: {
      list: {
        key: () => ["connection", "list"],
        queryOptions: () => ({
          queryKey: ["connection", "list"],
          queryFn: list,
        }),
      },
      unlink: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: unlink,
        }),
      },
    },
  },
}));

const linked = (brokenAt: Date | null = null) => [
  {
    kind: "google-calendar",
    accountEmail: "alex.work@gmail.com",
    brokenAt,
    settings: {},
  },
];

describe("GoogleCalendar", () => {
  beforeEach(() => {
    list.mockReset().mockResolvedValue([]);
    unlink.mockReset().mockResolvedValue(undefined);
    vi.mocked(authClient.linkSocial).mockReset();
  });

  it("sends the organiser to Google for calendar access, then back to this event", async () => {
    const event = eventFixture();
    renderWithRouter(<GoogleCalendar event={event} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Connect Google Calendar" })
    );

    await waitFor(() => {
      expect(authClient.linkSocial).toHaveBeenCalled();
    });
    const [request] = vi.mocked(authClient.linkSocial).mock.calls[0] ?? [];
    expect(request).toMatchObject({
      provider: "google",
      scopes: ["https://www.googleapis.com/auth/calendar.events"],
    });
    expect(request?.callbackURL).toBe(
      `${window.location.origin}/events/${event.id}/settings/connectors/calendar`
    );
  });

  it("disconnects a linked calendar", async () => {
    list.mockResolvedValue(linked());
    const event = eventFixture();
    renderWithRouter(<GoogleCalendar event={event} />);

    const menu = await openOptions();
    list.mockResolvedValue([]);
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Disconnect" }));

    await waitFor(() => {
      expect(unlink).toHaveBeenCalled();
    });
    expect(unlink.mock.calls[0]?.[0]).toEqual({
      eventId: event.id,
      kind: "google-calendar",
    });
    await screen.findByRole("button", { name: "Connect Google Calendar" });
  });

  it("offers no options before a calendar is linked", async () => {
    renderWithRouter(<GoogleCalendar event={eventFixture()} />);

    await screen.findByRole("button", { name: "Connect Google Calendar" });
    expect(
      screen.queryByRole("button", { name: "Google Calendar options" })
    ).toBeNull();
  });

  it("names the Google account a linked calendar belongs to", async () => {
    list.mockResolvedValue(linked());
    renderWithRouter(<GoogleCalendar event={eventFixture()} />);

    await screen.findByText(CONNECTED_TO);
    screen.getByText("Connected");
  });

  it("opens the linked account's Google Calendar in a new tab", async () => {
    list.mockResolvedValue(linked());
    renderWithRouter(<GoogleCalendar event={eventFixture()} />);

    const open = await screen.findByRole("link", { name: "Open calendar" });
    expect(open.getAttribute("href")).toBe(
      "https://calendar.google.com/calendar/r?authuser=alex.work%40gmail.com"
    );
    expect(open.getAttribute("target")).toBe("_blank");
    expect(open.getAttribute("rel")).toContain("noopener");
  });

  it("asks to reconnect once Google stops accepting the link", async () => {
    list.mockResolvedValue(linked(new Date("2027-01-10T00:00:00Z")));
    renderWithRouter(<GoogleCalendar event={eventFixture()} />);

    await screen.findByText(STOPPED_ACCEPTING);
    screen.getByText("Needs reconnecting");
    fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));

    await waitFor(() => {
      expect(authClient.linkSocial).toHaveBeenCalled();
    });
    const menu = await openOptions();
    within(menu).getByRole("menuitem", { name: "Disconnect" });
  });

  it("shows hosts nothing", async () => {
    const { container, router } = renderWithRouter(
      <GoogleCalendar event={eventFixture({ role: "host" })} />
    );
    await router.load();

    expect(container.textContent).toBe("");
  });
});
