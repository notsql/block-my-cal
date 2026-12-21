import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { pickerToken } from "@/routes/_auth/events/$eventId/settings/connectors/sheet/-components/picker-token";

const SHEETS_SCOPE = "https://www.googleapis.com/auth/drive.file";

vi.mock("@/lib/auth-client", () => ({
  authClient: { listAccounts: vi.fn(), getAccessToken: vi.fn() },
}));

const account = (id: string, updatedAt: string, scopes: string[]) => ({
  id,
  providerId: "google",
  updatedAt: new Date(updatedAt),
  scopes,
});

describe("pickerToken", () => {
  beforeEach(() => {
    vi.mocked(authClient.listAccounts).mockReset();
    vi.mocked(authClient.getAccessToken).mockReset();
  });

  it("uses the Google login most recently granted Sheets access, as the server does", async () => {
    vi.mocked(authClient.listAccounts).mockResolvedValue({
      data: [
        account("acc_old", "2027-01-01T00:00:00Z", [SHEETS_SCOPE]),
        account("acc_new", "2027-01-02T00:00:00Z", [SHEETS_SCOPE]),
        account("acc_cal", "2027-01-03T00:00:00Z", ["openid"]),
      ],
    } as never);
    vi.mocked(authClient.getAccessToken).mockResolvedValue({
      data: { accessToken: "token-1" },
    } as never);

    expect(await pickerToken()).toBe("token-1");
    expect(authClient.getAccessToken).toHaveBeenCalledWith({
      accountId: "acc_new",
    });
  });

  it("gives null when no Google login has Sheets access", async () => {
    vi.mocked(authClient.listAccounts).mockResolvedValue({
      data: [account("acc_cal", "2027-01-03T00:00:00Z", ["openid"])],
    } as never);

    expect(await pickerToken()).toBeNull();
    expect(authClient.getAccessToken).not.toHaveBeenCalled();
  });
});
