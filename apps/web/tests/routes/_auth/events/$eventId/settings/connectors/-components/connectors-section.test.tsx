import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { ConnectorsSection } from "@/routes/_auth/events/$eventId/settings/connectors/-components/connectors-section";

import { renderWithRouter } from "../../../../../../../render-with-router";
import { eventFixture } from "../../../-components/event-fixture";

const { list } = vi.hoisted(() => ({ list: vi.fn() }));

vi.mock("@/lib/auth-client", () => ({
  authClient: { linkSocial: vi.fn() },
}));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      unlinkCalendar: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: vi.fn(),
        }),
      },
      updateVideo: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: vi.fn(),
        }),
      },
      unlinkSheet: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: vi.fn(),
        }),
      },
      get: { key: () => ["event", "get"] },
    },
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
          mutationFn: vi.fn(),
        }),
      },
    },
  },
}));

const BROKEN_AT = new Date("2027-01-10T00:00:00Z");

const services = [
  { title: "Google Calendar", provider: "Google", logo: "google-calendar" },
  {
    title: "Outlook Calendar",
    provider: "Microsoft",
    logo: "outlook-calendar",
  },
  {
    title: "Google Sheets",
    provider: "Google",
    logo: "google-sheets",
    menuItem: "Create new sheet",
  },
  {
    title: "Microsoft Excel",
    provider: "Microsoft",
    logo: "microsoft-excel",
    menuItem: "Create new workbook",
  },
  { title: "Google Meet", provider: "Google", logo: "google-meet" },
  { title: "Microsoft Teams", provider: "Microsoft", logo: "microsoft-teams" },
];

const brokenEvent = eventFixture({
  calendarAccountId: "acc_01",
  calendarBrokenAt: BROKEN_AT,
  sheetAccountId: "acc_01",
  sheetBrokenAt: BROKEN_AT,
  spreadsheetId: "picked-1",
});

const brokenConnections = [
  "outlook-calendar",
  "microsoft-excel",
  "google-meet",
  "microsoft-teams",
].map((kind) => ({
  kind,
  accountEmail: "alex@contoso.com",
  brokenAt: BROKEN_AT,
  settings: { workbookId: "book-1", worksheetId: "{1}", webUrl: null },
}));

const findRow = async (title: string): Promise<HTMLElement> => {
  await screen.findByRole("heading", { name: title });
  const row = screen
    .getAllByRole("listitem")
    .find((item) => within(item).queryByRole("heading", { name: title }));

  if (row === undefined) {
    throw new Error(`No row for ${title}`);
  }

  return row;
};

// What is seen, without any text kept for screen readers.
const visibleText = (element: HTMLElement): string => {
  const copy = element.cloneNode(true) as HTMLElement;
  for (const hidden of copy.querySelectorAll(".sr-only")) {
    hidden.remove();
  }

  return copy.textContent.trim();
};

describe("ConnectorsSection", () => {
  beforeEach(() => {
    list.mockReset().mockResolvedValue([]);
    vi.mocked(authClient.linkSocial).mockReset();
  });

  it("lists the connectors under their own heading", async () => {
    renderWithRouter(<ConnectorsSection event={eventFixture()} />);

    await screen.findByRole("heading", { name: "Connectors" });
  });

  it.each(services)(
    "offers $title one button that reads Connect and is named after it",
    async ({ title }) => {
      renderWithRouter(<ConnectorsSection event={eventFixture()} />);

      const row = await findRow(title);
      const buttons = within(row).getAllByRole("button");
      expect(buttons.map(visibleText)).toEqual(["Connect"]);
      within(row).getByRole("button", { name: `Connect ${title}` });
    }
  );

  it.each(services)(
    "offers to reconnect $title once its connection is broken",
    async ({ title }) => {
      list.mockResolvedValue(brokenConnections);
      renderWithRouter(<ConnectorsSection event={brokenEvent} />);

      const row = await findRow(title);
      const button = await within(row).findByRole("button", {
        name: "Reconnect",
      });
      expect(visibleText(button)).toBe("Reconnect");
      within(row).getByRole("button", { name: `${title} options` });
      expect(within(row).getAllByRole("button")).toHaveLength(2);
    }
  );

  it.each(services)(
    "says $provider is opening while $title connects",
    async ({ title, provider, menuItem }) => {
      vi.mocked(authClient.linkSocial).mockReturnValue(
        Promise.withResolvers<never>().promise
      );
      renderWithRouter(<ConnectorsSection event={eventFixture()} />);

      const row = await findRow(title);
      fireEvent.click(
        within(row).getByRole("button", { name: `Connect ${title}` })
      );
      if (menuItem !== undefined) {
        fireEvent.click(
          await screen.findByRole("menuitem", { name: menuItem })
        );
      }

      const button = await within(row).findByRole<HTMLButtonElement>("button", {
        name: `Opening ${provider}…`,
      });
      expect(visibleText(button)).toBe(`Opening ${provider}…`);
      await waitFor(() => {
        expect(button.disabled).toBe(true);
      });
    }
  );

  it.each(services)(
    "shows $title's logo without announcing it",
    async ({ title, logo }) => {
      renderWithRouter(<ConnectorsSection event={eventFixture()} />);

      const row = await findRow(title);
      expect(within(row).getByAltText("").getAttribute("src")).toBe(
        `/connectors/${logo}.svg`
      );
      expect(within(row).queryByRole("img")).toBeNull();
    }
  );
});
