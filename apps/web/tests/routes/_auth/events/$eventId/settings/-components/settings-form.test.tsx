import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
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
      delete: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: vi.fn(),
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
      allowedEmails: [],
      verifyEmail: false,
    });
  });

  it("only offers Save once something has changed", async () => {
    renderWithRouter(<SettingsForm event={eventFixture()} />);

    const save = await screen.findByRole("button", { name: "Save changes" });
    expect(save).toHaveProperty("disabled", true);

    fireEvent.change(screen.getByLabelText("Event name"), {
      target: { value: "Robotics 2027" },
    });

    await waitFor(() => {
      expect(save).toHaveProperty("disabled", false);
    });
  });

  it("discards changes", async () => {
    renderWithRouter(<SettingsForm event={eventFixture()} />);

    const name = await screen.findByLabelText("Event name");
    fireEvent.change(name, { target: { value: "Robotics 2027" } });
    fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));

    await waitFor(() => {
      expect(name).toHaveProperty("value", "Robotics Society Recruitment");
    });
    expect(screen.getByRole("button", { name: "Save changes" })).toHaveProperty(
      "disabled",
      true
    );
  });

  it("offers Save while another interview length is still being typed", async () => {
    renderWithRouter(<SettingsForm event={eventFixture()} />);

    fireEvent.click(await screen.findByRole("button", { name: "Other" }));
    fireEvent.change(
      screen.getByRole("spinbutton", { name: "Minutes per interview" }),
      { target: { value: "48" } }
    );

    const save = screen.getByRole("button", { name: "Save changes" });
    await waitFor(() => {
      expect(save).toHaveProperty("disabled", false);
    });
    fireEvent.click(save);
    await waitFor(() => {
      expect(update).toHaveBeenCalled();
    });
    expect(update.mock.calls[0]?.[0]).toMatchObject({ slotMinutes: 50 });
  });

  it("puts the saved length back in the box when changes are discarded", async () => {
    renderWithRouter(
      <SettingsForm event={eventFixture({ slotMinutes: 50 })} />
    );

    const minutes = await screen.findByRole("spinbutton", {
      name: "Minutes per interview",
    });
    expect(minutes).toHaveProperty("value", "50");
    fireEvent.change(minutes, { target: { value: "72" } });
    fireEvent.blur(minutes);
    fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));

    await waitFor(() => {
      expect(
        screen.getByRole("spinbutton", { name: "Minutes per interview" })
      ).toHaveProperty("value", "50");
    });
  });

  it("brings the box back when a preset picked over a saved length is discarded", async () => {
    renderWithRouter(
      <SettingsForm event={eventFixture({ slotMinutes: 50 })} />
    );

    fireEvent.click(await screen.findByRole("button", { name: "45 min" }));
    await waitFor(() => {
      expect(screen.queryByLabelText("Minutes per interview")).toBeNull();
    });
    fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));

    const minutes = await screen.findByRole("spinbutton", {
      name: "Minutes per interview",
    });
    expect(minutes).toHaveProperty("value", "50");
    screen.getByRole("button", { name: "Other", pressed: true });
  });

  it("asks before leaving with unsaved changes", async () => {
    const { router } = renderWithRouter(
      <SettingsForm event={eventFixture()} />
    );

    fireEvent.change(await screen.findByLabelText("Event name"), {
      target: { value: "Robotics 2027" },
    });
    act(() => {
      router.navigate({ to: "/events" });
    });

    await screen.findByRole("alertdialog", { name: "Leave without saving?" });
    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
    expect(router.state.location.pathname).toBe("/");
  });

  it("shows every setting without hiding any behind a toggle", async () => {
    renderWithRouter(<SettingsForm event={eventFixture()} />);

    await screen.findByLabelText("Event name");
    screen.getByRole("switch", { name: "Fix meetings automatically" });
    screen.getByLabelText("Hosts per team");
    expect(screen.queryByRole("button", { name: "More settings" })).toBeNull();
  });

  it("offers deleting the event alongside the panel settings", async () => {
    renderWithRouter(<SettingsForm event={eventFixture()} />);

    const panels = await screen.findByRole("group", { name: "Panels" });

    within(panels).getByRole("button", { name: "Delete event" });
  });

  it("leaves Google Calendar to the connectors page", async () => {
    renderWithRouter(<SettingsForm event={eventFixture()} />);

    await screen.findByRole("group", { name: "Panels" });

    expect(
      screen.queryByRole("button", { name: "Connect Google Calendar" })
    ).toBeNull();
  });
});
