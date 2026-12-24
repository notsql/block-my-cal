import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AvailabilityEditor } from "@/routes/_auth/events/$eventId/availability/-components/availability-editor";

import { renderWithPreferences } from "../../../../../../render-with-preferences";
import { renderWithRouter } from "../../../../../../render-with-router";
import { eventFixture } from "../../-components/event-fixture";

const { calls } = vi.hoisted(() => ({
  calls: { list: vi.fn(), set: vi.fn() },
}));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    availabilityBlock: {
      list: {
        key: () => ["availabilityBlock", "list"],
        queryOptions: ({ input }: { input: unknown }) => ({
          queryKey: ["availabilityBlock", "list", input],
          queryFn: () => calls.list(input),
        }),
      },
      set: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: calls.set,
        }),
      },
    },
    event: { dashboard: { key: () => ["event", "dashboard"] } },
  },
}));

const event = eventFixture();
const MEMBER_ID = "mbr_01jh0000000000000000000001";

// Asia/Singapore runs 8 hours ahead of UTC all year.
const at = (time: string) => new Date(`2027-01-09T${time}:00+08:00`);

const renderEditor = (role: "host" | "organiser" = "organiser") =>
  renderWithRouter(
    <AvailabilityEditor
      event={eventFixture({ role })}
      label="Your availability"
      owner={{ memberId: MEMBER_ID }}
    />
  );

describe("AvailabilityEditor", () => {
  beforeEach(() => {
    calls.list
      .mockReset()
      .mockResolvedValue([
        { id: "blk_1", startsAt: at("09:00"), endsAt: at("10:00") },
      ]);
    calls.set.mockReset().mockResolvedValue([]);
  });

  it("saves the time marked free alongside what was saved", async () => {
    renderEditor();

    const save = await screen.findByRole("button", {
      name: "Save availability",
    });
    expect(save.hasAttribute("disabled")).toBe(true);

    fireEvent.click(
      await screen.findByRole("button", { name: "Sat 09/01, 10:00 to 10:30" })
    );
    fireEvent.click(save);

    await waitFor(() => {
      expect(calls.set).toHaveBeenCalled();
    });
    expect(calls.set.mock.calls[0]?.[0]).toEqual({
      eventId: event.id,
      owner: { memberId: MEMBER_ID },
      blocks: [{ startsAt: at("09:00"), endsAt: at("10:30") }],
    });
  });

  it("puts unsaved changes back when discarded", async () => {
    renderEditor();

    const free = await screen.findByRole("button", {
      name: "Sat 09/01, 09:00 to 09:30",
    });
    await waitFor(() => {
      expect(free.getAttribute("aria-pressed")).toBe("true");
    });
    fireEvent.click(free);
    expect(free.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(free.getAttribute("aria-pressed")).toBe("true");
  });

  it("pages through the event's days", async () => {
    renderEditor();

    await screen.findByRole("columnheader", { name: "Sat 09/01" });
    fireEvent.click(screen.getByRole("button", { name: "Next days" }));

    await screen.findByRole("columnheader", { name: "Sat 16/01" });
    fireEvent.click(screen.getByRole("button", { name: "Next days" }));

    await screen.findByRole("columnheader", { name: "Sat 23/01" });
    expect(
      screen.getByRole("button", { name: "Next days" }).hasAttribute("disabled")
    ).toBe(true);
  });

  it("shows every hour of the day when asked", async () => {
    renderEditor();

    await screen.findByRole("rowheader", { name: "08:00" });
    expect(screen.queryByRole("rowheader", { name: "06:00" })).toBeNull();

    fireEvent.click(screen.getByRole("switch", { name: "Show all hours" }));
    await screen.findByRole("rowheader", { name: "06:00" });
  });

  it.each(["host", "organiser"] as const)(
    "shows only your own availability to an %s",
    async (role) => {
      renderEditor(role);

      await screen.findByRole("table", { name: "Your availability" });
      expect(
        screen.queryByRole("combobox", { name: "Whose availability" })
      ).toBeNull();
    }
  );

  it("saves a room's availability to that room", async () => {
    const roomId = "room_01jh0000000000000000000001";
    renderWithRouter(
      <AvailabilityEditor
        event={eventFixture()}
        label="Availability for Lab 2"
        owner={{ roomId }}
      />
    );

    await screen.findByRole("table", { name: "Availability for Lab 2" });
    fireEvent.click(
      await screen.findByRole("button", { name: "Sat 09/01, 10:00 to 10:30" })
    );
    fireEvent.click(screen.getByRole("button", { name: "Save availability" }));

    await waitFor(() => {
      expect(calls.set.mock.calls[0]?.[0]).toMatchObject({
        owner: { roomId },
      });
    });
  });

  it("writes days and times the way the person chose, and saves the same moments", async () => {
    renderWithPreferences(
      <AvailabilityEditor
        event={event}
        label="Your availability"
        owner={{ memberId: MEMBER_ID }}
      />,
      { dateFormat: "ymd", timeFormat: "12h" }
    );

    await screen.findByRole("columnheader", { name: "Sat 01-09" });
    screen.getByRole("rowheader", { name: "8:00 am" });
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Sat 01-09, 10:00 am to 10:30 am",
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Save availability" }));

    await waitFor(() => {
      expect(calls.set.mock.calls[0]?.[0]).toMatchObject({
        blocks: [{ startsAt: at("09:00"), endsAt: at("10:30") }],
      });
    });
  });
});
