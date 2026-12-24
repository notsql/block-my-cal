import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { MicrosoftExcel } from "@/routes/_auth/events/$eventId/settings/connectors/-components/microsoft-excel";

import { renderWithRouter } from "../../../../../../../render-with-router";
import { eventFixture } from "../../../-components/event-fixture";

const STOPPED_ACCEPTING = /Microsoft stopped accepting alex@contoso\.com/u;
const IN_ONEDRIVE = /in alex@contoso\.com's OneDrive/u;
const WEB_URL = "https://contoso.test/book-1";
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

const linked = (
  values: { brokenAt?: Date | null; webUrl?: string | null } = {}
) => [
  {
    kind: "microsoft-excel",
    accountEmail: "alex@contoso.com",
    brokenAt: values.brokenAt ?? null,
    settings: {
      workbookId: "book-1",
      worksheetId: "{1}",
      webUrl: values.webUrl === undefined ? WEB_URL : values.webUrl,
    },
  },
];

const openOptions = async (): Promise<HTMLElement> => {
  fireEvent.click(
    await screen.findByRole("button", { name: "Microsoft Excel options" })
  );

  return await screen.findByRole("menu");
};

const openConnectMenu = async (
  name = "Connect Microsoft Excel"
): Promise<HTMLElement> => {
  fireEvent.click(await screen.findByRole("button", { name }));

  return await screen.findByRole("menu");
};

const itemNames = (menu: HTMLElement) =>
  within(menu)
    .getAllByRole("menuitem")
    .map((item) => item.textContent);

const linkRequest = async () => {
  await waitFor(() => {
    expect(authClient.linkSocial).toHaveBeenCalled();
  });

  return vi.mocked(authClient.linkSocial).mock.calls[0]?.[0];
};

describe("MicrosoftExcel", () => {
  beforeEach(() => {
    list.mockReset().mockResolvedValue([]);
    unlink.mockReset().mockResolvedValue(undefined);
    vi.mocked(authClient.linkSocial).mockReset();
  });

  it("asks whether to create or choose a workbook before leaving the page", async () => {
    renderWithRouter(<MicrosoftExcel event={eventFixture()} />);

    const menu = await openConnectMenu();

    expect(itemNames(menu)).toEqual([
      "Create new workbook",
      "Choose existing workbook",
    ]);
    expect(authClient.linkSocial).not.toHaveBeenCalled();
  });

  it("sends the organiser to Microsoft for a new workbook, then back to this event", async () => {
    const event = eventFixture();
    renderWithRouter(<MicrosoftExcel event={event} />);

    const menu = await openConnectMenu();
    fireEvent.click(
      within(menu).getByRole("menuitem", { name: "Create new workbook" })
    );

    const request = await linkRequest();
    expect(request).toMatchObject({
      provider: "microsoft",
      scopes: ["Files.ReadWrite"],
    });
    expect(request?.callbackURL).toBe(
      `${window.location.origin}/events/${event.id}/settings/connectors/excel`
    );
  });

  it("comes back to choose a workbook the organiser already has", async () => {
    renderWithRouter(<MicrosoftExcel event={eventFixture()} />);

    const menu = await openConnectMenu();
    fireEvent.click(
      within(menu).getByRole("menuitem", { name: "Choose existing workbook" })
    );

    const request = await linkRequest();
    expect(new URL(String(request?.callbackURL)).searchParams.get("pick")).toBe(
      "true"
    );
  });

  it("opens the linked workbook", async () => {
    list.mockResolvedValue(linked());
    renderWithRouter(<MicrosoftExcel event={eventFixture()} />);

    const open = await screen.findByRole("link", { name: "Open workbook" });
    expect(open.getAttribute("href")).toBe(WEB_URL);
    screen.getByText(IN_ONEDRIVE);
    screen.getByText("Connected");
    expect(screen.queryByRole("button", { name: CONNECT })).toBeNull();
  });

  it("says the workbook is being set up until its first sync", async () => {
    list.mockResolvedValue(linked({ webUrl: null }));
    renderWithRouter(<MicrosoftExcel event={eventFixture()} />);

    await screen.findByText("Setting up workbook");
    expect(screen.queryByRole("link", { name: "Open workbook" })).toBeNull();
    expect(screen.queryByRole("button", { name: CONNECT })).toBeNull();
  });

  it("offers another workbook, and unlinks this one", async () => {
    list.mockResolvedValue(linked());
    const event = eventFixture();
    renderWithRouter(<MicrosoftExcel event={event} />);

    const menu = await openOptions();
    within(menu).getByRole("menuitem", { name: "Choose another workbook" });
    fireEvent.click(
      within(menu).getByRole("menuitem", { name: "Unlink workbook" })
    );

    await waitFor(() => {
      expect(unlink).toHaveBeenCalled();
    });
    expect(unlink.mock.calls[0]?.[0]).toEqual({
      eventId: event.id,
      kind: "microsoft-excel",
    });
  });

  it("asks to connect again once Microsoft refuses the workbook", async () => {
    list.mockResolvedValue(
      linked({ brokenAt: new Date("2027-01-10T00:00:00Z") })
    );
    renderWithRouter(<MicrosoftExcel event={eventFixture()} />);

    await screen.findByText(STOPPED_ACCEPTING);
    screen.getByText("Needs reconnecting");
  });

  it("offers the same choice when reconnecting", async () => {
    list.mockResolvedValue(
      linked({ brokenAt: new Date("2027-01-10T00:00:00Z") })
    );
    const event = eventFixture();
    renderWithRouter(<MicrosoftExcel event={event} />);

    const menu = await openConnectMenu("Reconnect");
    expect(itemNames(menu)).toEqual([
      "Create new workbook",
      "Choose existing workbook",
    ]);
    fireEvent.click(
      within(menu).getByRole("menuitem", { name: "Choose existing workbook" })
    );

    const request = await linkRequest();
    expect(request?.callbackURL).toBe(
      `${window.location.origin}/events/${event.id}/settings/connectors/excel?pick=true`
    );
  });

  it("shows hosts nothing", async () => {
    const { container, router } = renderWithRouter(
      <MicrosoftExcel event={eventFixture({ role: "host" })} />
    );
    await router.load();

    expect(container.textContent).toBe("");
  });
});
