import { isRedirect } from "@tanstack/react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Route } from "@/routes/_auth/events/$eventId/settings/connectors/calendar/index";
import { client } from "@/utils/orpc";

vi.mock("@/utils/orpc", () => ({
  client: { event: { linkCalendar: vi.fn() } },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const EVENT_ID = "evt_01jh0000000000000000000000";

// Google sends the organiser back here; the route links the calendar and moves on.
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

describe("calendar callback", () => {
  beforeEach(() => {
    vi.mocked(client.event.linkCalendar).mockReset();
  });

  it("links the calendar, then returns to the event's connectors", async () => {
    vi.mocked(client.event.linkCalendar).mockResolvedValue({} as never);

    const thrown = await landOnCallback();

    expect(client.event.linkCalendar).toHaveBeenCalledWith({
      eventId: EVENT_ID,
    });
    expect(isRedirect(thrown)).toBe(true);
    expect(thrown).toMatchObject({
      options: { to: "/events/$eventId/settings/connectors" },
    });
  });

  it("still returns to the connectors when linking fails", async () => {
    vi.mocked(client.event.linkCalendar).mockRejectedValue(
      new Error("[event] Connect Google Calendar first")
    );

    expect(isRedirect(await landOnCallback())).toBe(true);
  });
});
