import { isRedirect } from "@tanstack/react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Route } from "@/routes/_auth/events/$eventId/settings/connectors/meet/index";
import { client } from "@/utils/orpc";

vi.mock("@/utils/orpc", () => ({
  client: { connection: { link: vi.fn() } },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const EVENT_ID = "evt_01jh0000000000000000000000";

// Google sends the organiser back here; the route connects Google Meet and moves on.
const landOnCallback = async (): Promise<unknown> => {
  const beforeLoad = Route.options.beforeLoad as unknown as (input: {
    params: { eventId: string };
  }) => Promise<void>;

  try {
    await beforeLoad({ params: { eventId: EVENT_ID } });
  } catch (thrown) {
    return thrown;
  }

  return undefined;
};

describe("meet callback", () => {
  beforeEach(() => {
    vi.mocked(client.connection.link).mockReset();
  });

  it("connects Google Meet, then returns to the event's connectors", async () => {
    vi.mocked(client.connection.link).mockResolvedValue(undefined);

    const thrown = await landOnCallback();

    expect(client.connection.link).toHaveBeenCalledWith({
      eventId: EVENT_ID,
      kind: "google-meet",
    });
    expect(isRedirect(thrown)).toBe(true);
    expect(thrown).toMatchObject({
      options: { to: "/events/$eventId/settings/connectors" },
    });
  });

  it("still returns to the connectors when linking fails", async () => {
    vi.mocked(client.connection.link).mockRejectedValue(
      new Error("[connection] Connect Google Meet first")
    );

    expect(isRedirect(await landOnCallback())).toBe(true);
  });
});
