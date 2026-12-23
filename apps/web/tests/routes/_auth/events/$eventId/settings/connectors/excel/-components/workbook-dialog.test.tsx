import { QueryClient } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { setOneDrivePicker } from "@/lib/onedrive-sign-in";
import { scopedToken } from "@/lib/scoped-token";
import { connectPicker } from "@/routes/_auth/events/$eventId/settings/connectors/excel/-components/connect-picker";
import { WorkbookDialog } from "@/routes/_auth/events/$eventId/settings/connectors/excel/-components/workbook-dialog";

import { renderWithRouter } from "../../../../../../../../render-with-router";

const EVENT_ID = "evt_01jh0000000000000000000000";
const CONNECTORS = `/events/${EVENT_ID}/settings/connectors`;
const NOT_THEIRS = /isn't in the OneDrive you connected/u;

const { link } = vi.hoisted(() => ({ link: vi.fn() }));

vi.mock("@/lib/scoped-token", () => ({ scopedToken: vi.fn() }));
vi.mock(
  "@/routes/_auth/events/$eventId/settings/connectors/excel/-components/connect-picker",
  () => ({
    connectPicker: vi.fn(),
  })
);
vi.mock("@/utils/orpc", () => ({
  client: { connection: { link } },
  orpc: { connection: { list: { key: () => ["connection", "list"] } } },
}));

const fetchMock = vi.fn<typeof fetch>();

const picker = async () => {
  await screen.findByTitle("Your OneDrive");
  const [options] = vi.mocked(connectPicker).mock.lastCall ?? [];

  if (!options) {
    throw new Error("The picker never opened");
  }

  return options;
};

const pickBook = async () => {
  const { onPicked } = await picker();
  onPicked("book-1");
};

// Signed in to OneDrive, as the return page leaves things, unless told otherwise.
const renderDialog = (signedIn = true) => {
  const queryClient = new QueryClient();

  if (signedIn) {
    setOneDrivePicker(queryClient, EVENT_ID, {
      pickerUrl: "https://onedrive.live.com/picker",
      token: "pick-1",
    });
  }

  return renderWithRouter(
    <>
      <p>Connectors page</p>
      <WorkbookDialog eventId={EVENT_ID} />
    </>,
    CONNECTORS,
    queryClient
  );
};

const expectClosed = async () => {
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBe(null);
  });
};

describe("WorkbookDialog", () => {
  beforeEach(() => {
    link.mockReset().mockResolvedValue(undefined);
    fetchMock.mockReset().mockResolvedValue(Response.json({ id: "book-1" }));
    vi.stubGlobal("fetch", fetchMock);
    vi.mocked(scopedToken).mockReset().mockResolvedValue("graph-1");
    vi.mocked(connectPicker).mockReset().mockReturnValue(vi.fn());
  });

  it("stays shut until the organiser has signed in to OneDrive", async () => {
    renderDialog(false);

    await screen.findByText("Connectors page");
    expect(screen.queryByRole("dialog")).toBe(null);
  });

  it("opens the picker with OneDrive's own token", async () => {
    renderDialog();

    const dialog = await screen.findByRole("dialog", {
      name: "Choose a workbook",
    });
    // Only its title and close button, leaving the room to the picker.
    expect(dialog.textContent).toBe("Choose a workbookClose");
    expect(await picker()).toMatchObject({
      pickerUrl: "https://onedrive.live.com/picker",
      token: "pick-1",
    });
    expect(link).not.toHaveBeenCalled();
  });

  it("links the picked workbook, then closes", async () => {
    renderDialog();
    await pickBook();

    await expectClosed();
    expect(link).toHaveBeenCalledWith({
      eventId: EVENT_ID,
      kind: "microsoft-excel",
      workbookId: "book-1",
    });
  });

  it("closes without linking when cancelled in the picker", async () => {
    renderDialog();
    const { onCancel } = await picker();
    onCancel();

    await expectClosed();
    expect(link).not.toHaveBeenCalled();
  });

  it("closes without linking from its own close button", async () => {
    renderDialog();
    await picker();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    await expectClosed();
    expect(link).not.toHaveBeenCalled();
  });

  it("refuses a workbook the sync could not reach, and offers the picker again", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }));
    renderDialog();
    await pickBook();

    await screen.findByText(NOT_THEIRS);
    await picker();
    expect(link).not.toHaveBeenCalled();
  });
});
