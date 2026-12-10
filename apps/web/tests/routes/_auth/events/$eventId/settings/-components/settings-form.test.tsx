import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsForm } from "@/routes/_auth/events/$eventId/settings/-components/settings-form";

import { renderWithRouter } from "../../../../../../render-with-router";
import { eventFixture } from "../../-components/event-fixture";

const { update } = vi.hoisted(() => ({ update: vi.fn() }));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      update: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: update,
        }),
      },
      get: { key: () => ["event", "get"] },
      list: { key: () => ["event", "list"] },
    },
  },
}));

describe("SettingsForm", () => {
  beforeEach(() => {
    update.mockReset().mockResolvedValue({});
  });

  it("starts from the event's settings and saves the changes", async () => {
    const event = eventFixture({
      mode: "bulk",
      bulkDeadline: new Date("2027-01-08T10:00:00Z"),
      timeZone: "Asia/Singapore",
    });
    renderWithRouter(<SettingsForm event={event} />);

    const name = await screen.findByLabelText("Event name");
    expect(name).toHaveProperty("value", "Robotics Society Recruitment");
    fireEvent.change(name, { target: { value: "Robotics 2027" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(update).toHaveBeenCalled();
    });
    expect(update.mock.calls[0]?.[0]).toEqual({
      eventId: event.id,
      name: "Robotics 2027",
      startsOn: "2027-01-09",
      endsOn: "2027-01-23",
      slotMinutes: 30,
      format: "online",
      access: "open",
      mode: "bulk",
      bulkDeadline: "2027-01-08T18:00",
      timeZone: "Asia/Singapore",
      groupCap: 1,
      hostsPerTeam: 1,
      maxTeams: null,
      requireRoom: false,
      autoReassign: false,
    });
  });
});
