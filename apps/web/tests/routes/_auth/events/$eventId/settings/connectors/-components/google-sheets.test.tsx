import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { GoogleSheets } from "@/routes/_auth/events/$eventId/settings/connectors/-components/google-sheets";

import { renderWithRouter } from "../../../../../../../render-with-router";
import { eventFixture } from "../../../-components/event-fixture";

const SHEETS_SCOPE = "https://www.googleapis.com/auth/drive.file";
const IN_DRIVE = /a sheet in alex\.work@gmail\.com's Drive/u;
const CREATING = /Creating the sheet in alex\.work@gmail\.com's Drive/u;
const STOPPED_ACCEPTING = /Google stopped accepting alex\.work@gmail\.com/u;
const CONNECT = /connect/iu;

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

const BROKEN_AT = new Date("2027-01-10T00:00:00Z");
const PICKED = { responsesTabId: 6, spreadsheetId: "picked-1", tabId: 5 };
const NOT_CREATED = { responsesTabId: null, spreadsheetId: null, tabId: null };

const linked = ({
  brokenAt = null,
  settings = PICKED,
}: {
  brokenAt?: Date | null;
  settings?: typeof NOT_CREATED | typeof PICKED;
} = {}) => [
  {
    kind: "google-sheets",
    accountEmail: "alex.work@gmail.com",
    brokenAt,
    settings,
  },
];

const openOptions = async (): Promise<HTMLElement> => {
  fireEvent.click(
    await screen.findByRole("button", { name: "Google Sheets options" })
  );

  return await screen.findByRole("menu");
};

const openConnectMenu = async (
  name = "Connect Google Sheets"
): Promise<HTMLElement> => {
  fireEvent.click(await screen.findByRole("button", { name }));

  return await screen.findByRole("menu");
};

const itemNames = (menu: HTMLElement) =>
  within(menu)
    .getAllByRole("menuitem")
    .map((item) => item.textContent);

const linkRequest = () => vi.mocked(authClient.linkSocial).mock.calls[0]?.[0];

describe("GoogleSheets", () => {
  beforeEach(() => {
    list.mockReset().mockResolvedValue([]);
    unlink.mockReset().mockResolvedValue(undefined);
    vi.mocked(authClient.linkSocial).mockReset();
  });

  it("asks whether to create or choose a sheet before leaving the page", async () => {
    renderWithRouter(<GoogleSheets event={eventFixture()} />);

    const menu = await openConnectMenu();

    expect(itemNames(menu)).toEqual([
      "Create new sheet",
      "Choose existing sheet",
    ]);
    expect(authClient.linkSocial).not.toHaveBeenCalled();
  });

  it("sends the organiser to Google, then back to create a new sheet", async () => {
    const event = eventFixture();
    renderWithRouter(<GoogleSheets event={event} />);

    const menu = await openConnectMenu();
    fireEvent.click(
      within(menu).getByRole("menuitem", { name: "Create new sheet" })
    );

    await waitFor(() => {
      expect(authClient.linkSocial).toHaveBeenCalled();
    });
    expect(linkRequest()).toMatchObject({
      provider: "google",
      scopes: [SHEETS_SCOPE],
      callbackURL: `${window.location.origin}/events/${event.id}/settings/connectors/sheet`,
    });
  });

  it("sends the organiser to Google, then back to pick one of their sheets", async () => {
    const event = eventFixture();
    renderWithRouter(<GoogleSheets event={event} />);

    const menu = await openConnectMenu();
    fireEvent.click(
      within(menu).getByRole("menuitem", { name: "Choose existing sheet" })
    );

    await waitFor(() => {
      expect(authClient.linkSocial).toHaveBeenCalled();
    });
    expect(linkRequest()?.callbackURL).toBe(
      `${window.location.origin}/events/${event.id}/settings/connectors/sheet?pick=true`
    );
  });

  it("opens the linked sheet at its tab, in a new tab", async () => {
    list.mockResolvedValue(linked());
    renderWithRouter(<GoogleSheets event={eventFixture()} />);

    await screen.findByText(IN_DRIVE);
    screen.getByText("Connected");
    expect(screen.queryByRole("button", { name: CONNECT })).toBeNull();
    const open = screen.getByRole("link", { name: "Open sheet" });
    expect(open.getAttribute("href")).toBe(
      "https://docs.google.com/spreadsheets/d/picked-1/edit#gid=5"
    );
    expect(open.getAttribute("target")).toBe("_blank");
    expect(open.getAttribute("rel")).toContain("noopener");
  });

  it("lets the organiser pick a different sheet while one is linked", async () => {
    list.mockResolvedValue(linked());
    const event = eventFixture();
    renderWithRouter(<GoogleSheets event={event} />);

    const menu = await openOptions();
    fireEvent.click(
      within(menu).getByRole("menuitem", { name: "Choose another sheet" })
    );

    await waitFor(() => {
      expect(authClient.linkSocial).toHaveBeenCalled();
    });
    expect(linkRequest()?.callbackURL).toBe(
      `${window.location.origin}/events/${event.id}/settings/connectors/sheet?pick=true`
    );
  });

  it("says the sheet is on its way before the first sync makes it", async () => {
    list.mockResolvedValue(linked({ settings: NOT_CREATED }));
    renderWithRouter(<GoogleSheets event={eventFixture()} />);

    await screen.findByText(CREATING);
    screen.getByText("Creating sheet");
    expect(screen.queryByRole("link", { name: "Open sheet" })).toBeNull();
    expect(screen.queryByRole("button", { name: CONNECT })).toBeNull();
  });

  it("offers to connect again once Google stops accepting the sheet", async () => {
    list.mockResolvedValue(linked({ brokenAt: BROKEN_AT }));
    renderWithRouter(<GoogleSheets event={eventFixture()} />);

    await screen.findByText(STOPPED_ACCEPTING);
    screen.getByText("Needs reconnecting");
    const menu = await openOptions();
    within(menu).getByRole("menuitem", { name: "Unlink sheet" });
  });

  it("unlinks a linked sheet", async () => {
    list.mockResolvedValue(linked());
    const event = eventFixture();
    renderWithRouter(<GoogleSheets event={event} />);

    const menu = await openOptions();
    list.mockResolvedValue([]);
    fireEvent.click(
      within(menu).getByRole("menuitem", { name: "Unlink sheet" })
    );

    await waitFor(() => {
      expect(unlink).toHaveBeenCalled();
    });
    expect(unlink.mock.calls[0]?.[0]).toEqual({
      eventId: event.id,
      kind: "google-sheets",
    });
    await screen.findByRole("button", { name: "Connect Google Sheets" });
  });

  it("offers the same choice when reconnecting", async () => {
    list.mockResolvedValue(linked({ brokenAt: BROKEN_AT }));
    const event = eventFixture();
    renderWithRouter(<GoogleSheets event={event} />);

    const menu = await openConnectMenu("Reconnect");
    expect(itemNames(menu)).toEqual([
      "Create new sheet",
      "Choose existing sheet",
    ]);
    fireEvent.click(
      within(menu).getByRole("menuitem", { name: "Choose existing sheet" })
    );

    await waitFor(() => {
      expect(authClient.linkSocial).toHaveBeenCalled();
    });
    expect(linkRequest()?.callbackURL).toBe(
      `${window.location.origin}/events/${event.id}/settings/connectors/sheet?pick=true`
    );
  });

  it("shows hosts nothing", async () => {
    const { container, router } = renderWithRouter(
      <GoogleSheets event={eventFixture({ role: "host" })} />
    );
    await router.load();

    expect(container.textContent).toBe("");
  });
});
