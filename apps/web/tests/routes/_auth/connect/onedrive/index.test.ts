import { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  finishOneDriveSignIn,
  oneDrivePickerQuery,
} from "@/lib/onedrive-sign-in";
import { Route } from "@/routes/_auth/connect/onedrive/index";

vi.mock("@/lib/onedrive-sign-in", async (original) => ({
  ...(await original<object>()),
  finishOneDriveSignIn: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const EVENT_ID = "evt_01jh0000000000000000000000";
const toConnectors = {
  options: {
    to: "/events/$eventId/settings/connectors",
    params: { eventId: EVENT_ID },
  },
};

// Microsoft sends the organiser back here from OneDrive's own sign-in.
const land = async (queryClient = new QueryClient()): Promise<unknown> => {
  const beforeLoad = Route.options.beforeLoad as unknown as (input: {
    context: { queryClient: QueryClient };
    search: { code?: string; state?: string };
  }) => Promise<void>;

  try {
    await beforeLoad({
      context: { queryClient },
      search: { code: "code-1", state: "state-1" },
    });
  } catch (thrown) {
    return thrown;
  }

  return undefined;
};

describe("OneDrive callback", () => {
  beforeEach(() => {
    vi.mocked(finishOneDriveSignIn).mockReset();
    vi.mocked(toast.error).mockReset();
  });

  it("returns to the event's connectors with the picker ready to open", async () => {
    vi.mocked(finishOneDriveSignIn).mockResolvedValue({
      eventId: EVENT_ID,
      pickerUrl: "https://onedrive.live.com/picker",
      token: "pick-1",
    });
    const queryClient = new QueryClient();

    expect(await land(queryClient)).toMatchObject(toConnectors);
    expect(finishOneDriveSignIn).toHaveBeenCalledWith({
      code: "code-1",
      state: "state-1",
    });
    expect(
      queryClient.getQueryData(oneDrivePickerQuery(EVENT_ID).queryKey)
    ).toEqual({
      pickerUrl: "https://onedrive.live.com/picker",
      token: "pick-1",
    });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("says so and returns to the connectors when Microsoft gives no access", async () => {
    vi.mocked(finishOneDriveSignIn).mockResolvedValue({
      eventId: EVENT_ID,
      pickerUrl: null,
      token: null,
    });

    expect(await land()).toMatchObject(toConnectors);
    expect(toast.error).toHaveBeenCalled();
  });

  it("falls back to the events list when it cannot tell which event", async () => {
    vi.mocked(finishOneDriveSignIn).mockResolvedValue({
      eventId: null,
      pickerUrl: null,
      token: null,
    });

    expect(await land()).toMatchObject({ options: { to: "/events" } });
  });

  it("does not strand the organiser when the network fails", async () => {
    vi.mocked(finishOneDriveSignIn).mockRejectedValue(new Error("offline"));

    expect(await land()).toMatchObject({ options: { to: "/events" } });
    expect(toast.error).toHaveBeenCalled();
  });
});
