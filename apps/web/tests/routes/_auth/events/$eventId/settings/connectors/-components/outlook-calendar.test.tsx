import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { OutlookCalendar } from "@/routes/_auth/events/$eventId/settings/connectors/-components/outlook-calendar";

import { renderWithRouter } from "../../../../../../../render-with-router";
import { eventFixture } from "../../../-components/event-fixture";

const STOPPED_ACCEPTING = /Microsoft stopped accepting alex@contoso\.com/u;
const CONNECTED_TO = /Connected to alex@contoso\.com\./u;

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

const linked = (values: { brokenAt?: Date | null } = {}) => [
  {
    kind: "outlook-calendar",
    accountEmail: "alex@contoso.com",
    brokenAt: values.brokenAt ?? null,
    settings: {},
  },
];

const openOptions = async (): Promise<HTMLElement> => {
  fireEvent.click(
    await screen.findByRole("button", { name: "Outlook Calendar options" })
  );

  return await screen.findByRole("menu");
};

describe("OutlookCalendar", () => {
  beforeEach(() => {
    list.mockReset().mockResolvedValue([]);
    unlink.mockReset().mockResolvedValue(undefined);
    vi.mocked(authClient.linkSocial).mockReset();
  });

  it("sends the organiser to Microsoft for calendar access, then back to this event", async () => {
    const event = eventFixture();
    renderWithRouter(<OutlookCalendar event={event} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Connect Outlook Calendar" })
    );

    await waitFor(() => {
      expect(authClient.linkSocial).toHaveBeenCalled();
    });
    const [request] = vi.mocked(authClient.linkSocial).mock.calls[0] ?? [];
    expect(request).toMatchObject({
      provider: "microsoft",
      scopes: ["Calendars.ReadWrite"],
    });
    expect(request?.callbackURL).toBe(
      `${window.location.origin}/events/${event.id}/settings/connectors/outlook`
    );
  });

  it("names the Microsoft account a linked calendar belongs to", async () => {
    list.mockResolvedValue(linked());
    renderWithRouter(<OutlookCalendar event={eventFixture()} />);

    await screen.findByText(CONNECTED_TO);
    screen.getByText("Connected");
  });

  it("disconnects a linked calendar", async () => {
    list.mockResolvedValue(linked());
    const event = eventFixture();
    renderWithRouter(<OutlookCalendar event={event} />);

    const menu = await openOptions();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Disconnect" }));

    await waitFor(() => {
      expect(unlink).toHaveBeenCalled();
    });
    expect(unlink.mock.calls[0]?.[0]).toEqual({
      eventId: event.id,
      kind: "outlook-calendar",
    });
  });

  it("asks to reconnect once Microsoft stops accepting the link", async () => {
    list.mockResolvedValue(
      linked({ brokenAt: new Date("2027-01-10T00:00:00Z") })
    );
    renderWithRouter(<OutlookCalendar event={eventFixture()} />);

    await screen.findByText(STOPPED_ACCEPTING);
    screen.getByText("Needs reconnecting");
    fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));

    await waitFor(() => {
      expect(authClient.linkSocial).toHaveBeenCalled();
    });
  });

  it("shows hosts nothing", async () => {
    const { container, router } = renderWithRouter(
      <OutlookCalendar event={eventFixture({ role: "host" })} />
    );
    await router.load();

    expect(container.textContent).toBe("");
  });
});
