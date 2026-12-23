import { isRedirect } from "@tanstack/react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { oneDriveSignInUrl } from "@/lib/onedrive-sign-in";
import { scopedToken } from "@/lib/scoped-token";
import { Route } from "@/routes/_auth/events/$eventId/settings/connectors/excel/index";
import { client } from "@/utils/orpc";

vi.mock("@/utils/orpc", () => ({
  client: { connection: { link: vi.fn(), microsoftPicker: vi.fn() } },
}));

vi.mock("@/lib/onedrive-sign-in", () => ({ oneDriveSignInUrl: vi.fn() }));

vi.mock("@/lib/scoped-token", () => ({ scopedToken: vi.fn() }));

vi.mock("@/lib/auth-client", () => ({ authClient: {} }));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const EVENT_ID = "evt_01jh0000000000000000000000";

// Microsoft sends the organiser back here; with no workbook to pick, the route links a new one.
const landOnCallback = async (pick?: boolean): Promise<unknown> => {
  const beforeLoad = Route.options.beforeLoad as unknown as (input: {
    params: { eventId: string };
    search: { pick?: boolean };
  }) => Promise<void>;

  try {
    await beforeLoad({ params: { eventId: EVENT_ID }, search: { pick } });
  } catch (thrown) {
    return thrown;
  }

  return undefined;
};

describe("excel callback", () => {
  beforeEach(() => {
    vi.mocked(client.connection.link).mockReset();
  });

  it("links a new workbook, then returns to the event's connectors", async () => {
    const thrown = await landOnCallback();

    expect(client.connection.link).toHaveBeenCalledWith({
      eventId: EVENT_ID,
      kind: "microsoft-excel",
    });
    expect(isRedirect(thrown)).toBe(true);
    expect(thrown).toMatchObject({
      options: { to: "/events/$eventId/settings/connectors" },
    });
  });

  it("still returns to the connectors when linking fails", async () => {
    vi.mocked(client.connection.link).mockRejectedValue(
      new Error("[connection] Connect Microsoft Excel first")
    );

    expect(isRedirect(await landOnCallback())).toBe(true);
  });

  it("goes on to OneDrive's own sign-in to choose a workbook", async () => {
    vi.mocked(scopedToken).mockResolvedValue("graph-1");
    vi.mocked(client.connection.microsoftPicker).mockResolvedValue({
      clientId: "client-1",
      loginHint: "alice@contoso.com",
    });
    vi.mocked(oneDriveSignInUrl).mockResolvedValue(
      "https://login.microsoftonline.com/x"
    );

    const thrown = await landOnCallback(true);

    expect(oneDriveSignInUrl).toHaveBeenCalledWith({
      clientId: "client-1",
      eventId: EVENT_ID,
      graphToken: "graph-1",
      loginHint: "alice@contoso.com",
    });
    expect(thrown).toMatchObject({
      options: { href: "https://login.microsoftonline.com/x" },
    });
    expect(client.connection.link).not.toHaveBeenCalled();
  });

  it("returns to the connectors when OneDrive cannot be opened", async () => {
    vi.mocked(scopedToken).mockResolvedValue(null);

    expect(await landOnCallback(true)).toMatchObject({
      options: { to: "/events/$eventId/settings/connectors" },
    });
    expect(client.connection.link).not.toHaveBeenCalled();
  });
});
