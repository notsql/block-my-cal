import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CreateEventForm } from "@/routes/_auth/events/new/-components/create-event-form";

import { renderWithRouter } from "../../../../../render-with-router";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      create: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: create,
        }),
      },
      list: { key: () => ["event", "list"] },
    },
  },
}));

const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
const ANYONE = /Anyone with the link/u;
const EACH_BOOKING = /As each guest books/u;
const AFTER_DEADLINE = /All at once after a deadline/u;

const pickDay = async (field: string, day: number) => {
  if (screen.queryByRole("grid") === null) {
    fireEvent.click(screen.getByRole("button", { name: field }));
  }
  const calendar = await screen.findByRole("grid");
  const button = within(calendar)
    .getAllByRole("button")
    .find((cell) => cell.textContent === String(day));

  if (button === undefined) {
    throw new Error(`No day ${day} in the calendar`);
  }

  fireEvent.click(button);
};

describe("CreateEventForm", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 0, 4, 9, 0));
    create.mockReset();
    create.mockResolvedValue({ id: "evt_1", name: "Robotics" });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts with sensible defaults", async () => {
    renderWithRouter(<CreateEventForm />);

    await screen.findByRole("button", { name: "30 min", pressed: true });
    screen.getByRole("radio", { name: "Online", checked: true });
    screen.getByRole("radio", { name: ANYONE, checked: true });
    screen.getByRole("radio", { name: EACH_BOOKING, checked: true });
    expect(screen.getByRole("combobox", { name: "Time zone" })).toHaveProperty(
      "value",
      timeZone
    );
  });

  it("asks for a name and a start date before creating", async () => {
    renderWithRouter(<CreateEventForm />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Create event" })
    );

    await screen.findByText("Give your event a name");
    screen.getByText("Choose a start date");
    expect(create).not.toHaveBeenCalled();
  });

  it("asks when bookings close in bulk mode", async () => {
    renderWithRouter(<CreateEventForm />);

    fireEvent.click(await screen.findByRole("radio", { name: AFTER_DEADLINE }));
    screen.getByRole("button", { name: "Bookings close on" });
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    await screen.findByText("Choose a date and time");
  });

  it("picks the start and end as one range", async () => {
    renderWithRouter(<CreateEventForm />);

    fireEvent.change(await screen.findByLabelText("Event name"), {
      target: { value: "Robotics" },
    });
    await pickDay("Dates", 20);
    await pickDay("Dates", 24);
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    await waitFor(() => {
      expect(create).toHaveBeenCalled();
    });
    expect(create.mock.calls[0]?.[0]).toMatchObject({
      startsOn: "2027-01-20",
      endsOn: "2027-01-24",
    });
  });

  it("only offers other lengths in steps of 5 minutes", async () => {
    renderWithRouter(<CreateEventForm />);

    fireEvent.click(await screen.findByRole("button", { name: "Other" }));
    const minutes = screen.getByRole("combobox", {
      name: "Minutes per interview",
    });
    const values = within(minutes)
      .getAllByRole("option")
      .map((option) => Number(option.getAttribute("value")));

    expect(values.every((value) => value % 5 === 0)).toBe(true);
    expect(values.at(0)).toBe(5);
    expect(values.at(-1)).toBe(480);
  });

  it("still asks for the deadline when bulk mode is picked after a failed try", async () => {
    renderWithRouter(<CreateEventForm />);

    const submit = await screen.findByRole("button", { name: "Create event" });
    fireEvent.click(submit);
    await screen.findByText("Give your event a name");
    fireEvent.click(screen.getByRole("radio", { name: AFTER_DEADLINE }));
    await screen.findByRole("button", { name: "Bookings close on" });
    fireEvent.click(submit);

    await screen.findByText("Choose a date and time");
  });

  it("sends the deadline as the day and 24-hour time picked", async () => {
    renderWithRouter(<CreateEventForm />);

    fireEvent.change(await screen.findByLabelText("Event name"), {
      target: { value: "Robotics" },
    });
    await pickDay("Dates", 20);
    fireEvent.click(screen.getByRole("checkbox", { name: "No end date" }));
    fireEvent.click(screen.getByRole("radio", { name: AFTER_DEADLINE }));
    await pickDay("Bookings close on", 15);
    fireEvent.change(screen.getByRole("combobox", { name: "Time" }), {
      target: { value: "17:30" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    await waitFor(() => {
      expect(create).toHaveBeenCalled();
    });
    expect(create.mock.calls[0]?.[0]).toMatchObject({
      mode: "bulk",
      bulkDeadline: "2027-01-15T17:30",
    });
  });

  it("only offers a required room for events that meet in person", async () => {
    renderWithRouter(<CreateEventForm />);

    fireEvent.click(
      await screen.findByRole("button", { name: "More settings" })
    );
    expect(
      screen.queryByRole("switch", { name: "Every meeting needs a room" })
    ).toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: "In person" }));

    await screen.findByRole("switch", { name: "Every meeting needs a room" });
  });

  it("creates the event with what was entered", async () => {
    renderWithRouter(<CreateEventForm />);

    fireEvent.change(await screen.findByLabelText("Event name"), {
      target: { value: "Robotics Society Recruitment" },
    });
    await pickDay("Dates", 20);
    fireEvent.click(screen.getByRole("checkbox", { name: "No end date" }));
    fireEvent.click(screen.getByRole("button", { name: "45 min" }));
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    await waitFor(() => {
      expect(create).toHaveBeenCalled();
    });
    expect(create.mock.calls[0]?.[0]).toEqual({
      name: "Robotics Society Recruitment",
      startsOn: "2027-01-20",
      endsOn: null,
      slotMinutes: 45,
      format: "online",
      access: "open",
      mode: "immediate",
      bulkDeadline: null,
      timeZone,
      groupCap: 1,
      hostsPerTeam: 1,
      maxTeams: null,
      requireRoom: false,
      autoReassign: false,
    });
  });

  it("opens the new event's page once it is created", async () => {
    const { router } = renderWithRouter(<CreateEventForm />);

    fireEvent.change(await screen.findByLabelText("Event name"), {
      target: { value: "Robotics Society Recruitment" },
    });
    await pickDay("Dates", 20);
    fireEvent.click(screen.getByRole("checkbox", { name: "No end date" }));
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/events/evt_1");
    });
  });
});
