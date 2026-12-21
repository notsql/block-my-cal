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

const { unlink } = vi.hoisted(() => ({ unlink: vi.fn() }));

vi.mock("@/lib/auth-client", () => ({
  authClient: { linkSocial: vi.fn() },
}));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      unlinkSheet: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: unlink,
        }),
      },
      get: { key: () => ["event", "get"] },
    },
  },
}));

const linked = {
  sheetAccountId: "acc_01",
  sheetEmail: "alex.work@gmail.com",
  spreadsheetId: "picked-1",
  sheetTabId: 5,
};

const openOptions = async (): Promise<HTMLElement> => {
  fireEvent.click(
    await screen.findByRole("button", { name: "Google Sheets options" })
  );

  return await screen.findByRole("menu");
};

const linkRequest = () => vi.mocked(authClient.linkSocial).mock.calls[0]?.[0];

describe("GoogleSheets", () => {
  beforeEach(() => {
    unlink.mockReset().mockResolvedValue(undefined);
    vi.mocked(authClient.linkSocial).mockReset();
  });

  it("sends the organiser to Google, then back to create a new sheet", async () => {
    const event = eventFixture();
    renderWithRouter(<GoogleSheets event={event} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Create new sheet" })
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

    fireEvent.click(
      await screen.findByRole("button", { name: "Choose existing sheet" })
    );

    await waitFor(() => {
      expect(authClient.linkSocial).toHaveBeenCalled();
    });
    expect(linkRequest()?.callbackURL).toBe(
      `${window.location.origin}/events/${event.id}/settings/connectors/sheet?pick=true`
    );
  });

  it("opens the linked sheet at its tab, in a new tab", async () => {
    renderWithRouter(<GoogleSheets event={eventFixture(linked)} />);

    await screen.findByText(IN_DRIVE);
    screen.getByText("Connected");
    const open = screen.getByRole("link", { name: "Open sheet" });
    expect(open.getAttribute("href")).toBe(
      "https://docs.google.com/spreadsheets/d/picked-1/edit#gid=5"
    );
    expect(open.getAttribute("target")).toBe("_blank");
    expect(open.getAttribute("rel")).toContain("noopener");
  });

  it("lets the organiser pick a different sheet while one is linked", async () => {
    const event = eventFixture(linked);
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
    renderWithRouter(
      <GoogleSheets
        event={eventFixture({
          ...linked,
          spreadsheetId: null,
          sheetTabId: null,
        })}
      />
    );

    await screen.findByText(CREATING);
    screen.getByText("Creating sheet");
    expect(screen.queryByRole("link", { name: "Open sheet" })).toBeNull();
  });

  it("offers to connect again once Google stops accepting the sheet", async () => {
    renderWithRouter(
      <GoogleSheets
        event={eventFixture({
          ...linked,
          sheetBrokenAt: new Date("2027-01-10T00:00:00Z"),
        })}
      />
    );

    await screen.findByText(STOPPED_ACCEPTING);
    screen.getByText("Needs reconnecting");
    screen.getByRole("button", { name: "Create new sheet" });
    screen.getByRole("button", { name: "Choose existing sheet" });
    const menu = await openOptions();
    within(menu).getByRole("menuitem", { name: "Unlink sheet" });
  });

  it("unlinks a linked sheet", async () => {
    const event = eventFixture(linked);
    renderWithRouter(<GoogleSheets event={event} />);

    const menu = await openOptions();
    fireEvent.click(
      within(menu).getByRole("menuitem", { name: "Unlink sheet" })
    );

    await waitFor(() => {
      expect(unlink).toHaveBeenCalled();
    });
    expect(unlink.mock.calls[0]?.[0]).toEqual({ eventId: event.id });
  });

  it("shows hosts nothing", async () => {
    const { container, router } = renderWithRouter(
      <GoogleSheets event={eventFixture({ role: "host" })} />
    );
    await router.load();

    expect(container.textContent).toBe("");
  });
});
