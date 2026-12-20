import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { GoogleCalendar } from "@/routes/_auth/events/$eventId/settings/connectors/-components/google-calendar";

import { renderWithRouter } from "../../../../../../../render-with-router";
import { eventFixture } from "../../../-components/event-fixture";

const STOPPED_ACCEPTING = /Google stopped accepting alex\.work@gmail\.com/u;
const CONNECTED_TO = /Connected to alex\.work@gmail\.com\./u;

const { unlink } = vi.hoisted(() => ({ unlink: vi.fn() }));

vi.mock("@/lib/auth-client", () => ({
  authClient: { linkSocial: vi.fn() },
}));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      unlinkCalendar: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: unlink,
        }),
      },
      get: { key: () => ["event", "get"] },
    },
  },
}));

describe("GoogleCalendar", () => {
  beforeEach(() => {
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
    const event = eventFixture({ calendarAccountId: "acc_01" });
    renderWithRouter(<GoogleCalendar event={event} />);

    fireEvent.click(await screen.findByRole("button", { name: "Disconnect" }));

    await waitFor(() => {
      expect(unlink).toHaveBeenCalled();
    });
    expect(unlink.mock.calls[0]?.[0]).toEqual({ eventId: event.id });
  });

  it("names the Google account a linked calendar belongs to", async () => {
    renderWithRouter(
      <GoogleCalendar
        event={eventFixture({
          calendarAccountId: "acc_01",
          calendarEmail: "alex.work@gmail.com",
        })}
      />
    );

    await screen.findByText(CONNECTED_TO);
  });

  it("asks to reconnect once Google stops accepting the link", async () => {
    const event = eventFixture({
      calendarAccountId: "acc_01",
      calendarBrokenAt: new Date("2027-01-10T00:00:00Z"),
      calendarEmail: "alex.work@gmail.com",
    });
    renderWithRouter(<GoogleCalendar event={event} />);

    await screen.findByText(STOPPED_ACCEPTING);
    fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));

    await waitFor(() => {
      expect(authClient.linkSocial).toHaveBeenCalled();
    });
    screen.getByRole("button", { name: "Disconnect" });
  });

  it("shows hosts nothing", async () => {
    const { container, router } = renderWithRouter(
      <GoogleCalendar event={eventFixture({ role: "host" })} />
    );
    await router.load();

    expect(container.textContent).toBe("");
  });
});
