import { QueryClient } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { ConnectorsSection } from "@/routes/_auth/events/$eventId/settings/connectors/-components/connectors-section";

import { renderWithRouter } from "../../../../../../../render-with-router";
import { visibleText } from "../../../../../../../visible-text";
import { eventFixture } from "../../../-components/event-fixture";

const { list } = vi.hoisted(() => ({ list: vi.fn() }));

vi.mock("@/lib/auth-client", () => ({
  authClient: { linkSocial: vi.fn() },
}));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      updateVideo: {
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
];

const sheet = { responsesTabId: 6, spreadsheetId: "picked-1", tabId: 5 };
const workbook = {
  responsesWorksheetId: "{2}",
  webUrl: null,
  workbookId: "book-1",
  worksheetId: "{1}",
};

const brokenConnections = [
  { kind: "google-calendar", settings: {} },
  { kind: "google-sheets", settings: sheet },
  { kind: "microsoft-excel", settings: workbook },
  { kind: "outlook-calendar", settings: {} },
].map((connection) => ({
  ...connection,
  accountEmail: "alex@example.com",
  brokenAt: BROKEN_AT,
}));

const rowOf = (title: string): HTMLElement => {
  const row = within(screen.getByRole("list", { name: "Connectors" }))
    .getAllByRole("listitem")
    .find((item) => within(item).queryByRole("heading", { name: title }));

  if (row === undefined) {
    throw new Error(`No row for ${title}`);
  }

  return row;
};

const isBusy = (title: string): boolean =>
  rowOf(title).getAttribute("aria-busy") === "true";

// The service's row, once its connection has loaded.
const findRow = async (title: string): Promise<HTMLElement> => {
  await screen.findByRole("heading", { name: title });
  await waitFor(() => {
    expect(isBusy(title)).toBe(false);
  });

  return rowOf(title);
};

const expectConnectable = async (title: string) => {
  const row = await findRow(title);
  within(row).getByRole("button", { name: `Connect ${title}` });
};

const expectAllLoading = async () => {
  await screen.findByRole("heading", { name: "Connectors" });

  for (const { title } of services) {
    expect(isBusy(title), `${title} is busy`).toBe(true);
    expect(within(rowOf(title)).queryAllByRole("button")).toEqual([]);
  }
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

  it("offers nothing to connect until it knows what is connected", async () => {
    const answer = Promise.withResolvers<object[]>();
    list.mockReturnValue(answer.promise);
    renderWithRouter(<ConnectorsSection event={eventFixture()} />);

    await expectAllLoading();

    answer.resolve([
      {
        kind: "google-calendar",
        accountEmail: "alex@example.com",
        brokenAt: null,
        settings: {},
      },
    ]);

    const connected = await findRow("Google Calendar");
    within(connected).getByRole("link", { name: "Open calendar" });
    await expectConnectable("Outlook Calendar");
    await expectConnectable("Google Sheets");
    await expectConnectable("Microsoft Excel");
  });

  it("stops loading and offers to connect when the connections cannot be loaded", async () => {
    const answer = Promise.withResolvers<object[]>();
    list.mockReturnValue(answer.promise);
    renderWithRouter(
      <ConnectorsSection event={eventFixture()} />,
      "/",
      new QueryClient({ defaultOptions: { queries: { retry: false } } })
    );

    await expectAllLoading();

    answer.reject(new Error("Offline"));

    await Promise.all(services.map(({ title }) => expectConnectable(title)));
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
      renderWithRouter(<ConnectorsSection event={eventFixture()} />);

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
});
