import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsForm } from "@/routes/_auth/events/$eventId/settings/-components/settings-form";

import { follows } from "../../../../../../components/booking/question-queries";
import {
  dateButton,
  dayIn,
  isInvalid,
  noEndDate,
  timeInput,
  typeTime,
} from "../../../../../../components/event-settings/date-queries";
import {
  clearClosingDate,
  closingDate,
  closingTime,
  isTimeDisabled,
  LATE_CHANGES,
  LATE_CHANGES_HELP,
  lateChanges,
  MANUALLY,
  queryClear,
  queryLateChanges,
  typeClosingTime,
} from "../../../../../../components/event-settings/deadline-queries";
import { isDisabled } from "../../../../../../is-disabled";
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

const EACH_BOOKING = /As each guest books/u;

const saveButton = () => screen.findByRole("button", { name: "Save changes" });

// Every setting there is, by its label, and how to find it.
const CONTROLS: Record<string, () => HTMLElement | null> = {
  "Event name": () => screen.queryByRole("textbox", { name: "Event name" }),
  "Start date": () => screen.queryByRole("button", { name: "Start date" }),
  "Start time": () => screen.queryByLabelText("Start time"),
  "End date": () => screen.queryByRole("button", { name: "End date" }),
  "End time": () => screen.queryByLabelText("End time"),
  "Time zone": () => screen.queryByRole("combobox", { name: "Time zone" }),
  "Delete event": () => screen.queryByRole("button", { name: "Delete event" }),
  "Interview length": () =>
    screen.queryByRole("group", { name: "Interview length" }),
  Format: () => screen.queryByRole("group", { name: "Format" }),
  "Hosts per team": () => screen.queryByLabelText("Hosts per team"),
  "Guests per meeting": () => screen.queryByLabelText("Guests per meeting"),
  "Every meeting needs a room": () =>
    screen.queryByRole("switch", { name: "Every meeting needs a room" }),
  "Fix meetings automatically": () =>
    screen.queryByRole("switch", { name: "Fix meetings automatically" }),
  "Who can book": () => screen.queryByRole("group", { name: "Who can book" }),
  "Allowed emails": () =>
    screen.queryByRole("textbox", { name: "Allowed emails" }),
  "Verify emails": () =>
    screen.queryByRole("switch", { name: "Verify emails" }),
  "Teams a guest can pick": () =>
    screen.queryByLabelText("Teams a guest can pick"),
  "When meetings are drafted": () =>
    screen.queryByRole("group", { name: "When meetings are drafted" }),
  "Bookings close on": () =>
    screen.queryByRole("button", { name: "Bookings close on" }),
  [LATE_CHANGES]: queryLateChanges,
};

// What the last save sent, in which leaving out late changes leaves them as they are: off,
// unless a test's event has them on.
const saved = async (): Promise<object> => {
  await waitFor(() => {
    expect(update).toHaveBeenCalled();
  });

  return { allowLateChanges: false, ...update.mock.lastCall?.[0] };
};

// The labels of the settings on the page, from top to bottom.
const shownSettings = (): string[] =>
  Object.entries(CONTROLS)
    .flatMap(([label, find]) => {
      const control = find();

      return control === null ? [] : [{ control, label }];
    })
    .sort((a, b) => (follows(a.control, b.control) ? -1 : 1))
    .map(({ label }) => label);

// No setting is at its default, so one that is dropped or reset shows in what is saved.
const meetsInPerson = () =>
  eventFixture({
    access: "open",
    allowedEmails: ["@nus.edu.sg"],
    autoReassign: true,
    bulkDeadline: new Date("2027-01-08T10:00:00Z"),
    endTime: "17:30",
    format: "in_person",
    groupCap: 3,
    hostsPerTeam: 2,
    maxTeams: 4,
    mode: "bulk",
    requireRoom: true,
    slotMinutes: 20,
    startTime: "09:15",
    thankYouMessage: "See you **there**.",
    verifyEmail: true,
  });

// What saving that event sends when nothing has been edited.
const SAVED = {
  eventId: "evt_01jh0000000000000000000000",
  name: "Robotics Society Recruitment",
  startsOn: "2027-01-09",
  endsOn: "2027-01-23",
  startTime: "09:15",
  endTime: "17:30",
  slotMinutes: 20,
  format: "in_person",
  access: "open",
  mode: "bulk",
  bulkDeadline: "2027-01-08T18:00",
  timeZone: "Asia/Singapore",
  groupCap: 3,
  hostsPerTeam: 2,
  maxTeams: 4,
  requireRoom: true,
  autoReassign: true,
  allowLateChanges: false,
  changeScope: "times_and_answers",
  allowedEmails: ["@nus.edu.sg"],
  verifyEmail: true,
  thankYouMessage: "See you **there**.",
};

const PAGES = [
  {
    page: "general" as const,
    settings: [
      "Event name",
      "Start date",
      "End date",
      "Start time",
      "End time",
      "Time zone",
      "Bookings close on",
      "Delete event",
    ],
    helps: [
      "Guests see this on the booking page.",
      "Every date and time in this event uses it.",
      "Optional. In the event's time zone.",
      "Delete this event for everyone",
    ],
    edit: () => {
      fireEvent.change(screen.getByLabelText("Event name"), {
        target: { value: "Robotics 2027" },
      });
    },
    edited: { name: "Robotics 2027" },
  },
  {
    page: "interviews" as const,
    settings: [
      "Interview length",
      "Format",
      "Hosts per team",
      "Guests per meeting",
      "Every meeting needs a room",
      "Fix meetings automatically",
    ],
    helps: [
      "How many of each chosen team's hosts sit on a panel.",
      "More than one makes a group interview.",
      "Slots with no free room are not offered.",
      "When a host drops out, find a new host or time on its own. When off, the meeting is flagged for you.",
    ],
    edit: () => {
      fireEvent.click(screen.getByRole("button", { name: "45 min" }));
    },
    edited: { slotMinutes: 45 },
  },
  {
    page: "booking" as const,
    settings: [
      "Who can book",
      "Allowed emails",
      "Verify emails",
      "Teams a guest can pick",
      "When meetings are drafted",
      "Bookings close on",
      LATE_CHANGES,
    ],
    helps: [
      "Leave empty to let guests pick any number.",
      "Guests pick slots, and you draft the meetings when you're ready.",
      "Optional. In the event's time zone.",
      LATE_CHANGES_HELP,
    ],
    edit: () => {
      fireEvent.change(screen.getByLabelText("Teams a guest can pick"), {
        target: { value: "2" },
      });
    },
    edited: { maxTeams: 2 },
  },
];

const needsRoom = (checked: boolean) =>
  screen.getByRole("switch", { name: "Every meeting needs a room", checked });

const settingsOn = (page: string) =>
  PAGES.find((each) => each.page === page)?.settings;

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
    renderWithRouter(<SettingsForm event={event} page="general" />);

    const name = await screen.findByLabelText("Event name");
    expect(name).toHaveProperty("value", "Robotics Society Recruitment");
    fireEvent.change(name, { target: { value: "Robotics 2027" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await saved()).toEqual({
      eventId: event.id,
      name: "Robotics 2027",
      startsOn: "2027-01-09",
      endsOn: "2027-01-23",
      startTime: null,
      endTime: null,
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
      allowLateChanges: false,
      changeScope: "times_and_answers",
      allowedEmails: [],
      verifyEmail: false,
      thankYouMessage: "",
    });
  });

  it("shows the event's start and end times, and saves them changed", async () => {
    renderWithRouter(<SettingsForm event={meetsInPerson()} page="general" />);
    const save = await saveButton();
    expect(dateButton("Start date").textContent).toBe("09/01/2027");
    expect(timeInput("Start time").value).toBe("09:15");
    expect(dateButton("End date").textContent).toBe("23/01/2027");
    expect(timeInput("End time").value).toBe("17:30");

    typeTime("Start time", "10:00");
    typeTime("End time", "");
    fireEvent.click(save);

    expect(await saved()).toEqual({
      ...SAVED,
      endTime: null,
      startTime: "10:00",
    });
  });

  it("drops only the end date when the event no longer ends", async () => {
    renderWithRouter(<SettingsForm event={meetsInPerson()} page="general" />);
    const save = await saveButton();

    fireEvent.click(noEndDate());
    fireEvent.click(save);

    expect(await saved()).toEqual({ ...SAVED, endsOn: null });
  });

  it("keeps when bookings close in a section of its own, between the dates and deleting", async () => {
    renderWithRouter(<SettingsForm event={meetsInPerson()} page="general" />);
    await saveButton();

    const dates = screen.getByRole("region", { name: "Dates and times" });
    const bookings = screen.getByRole("region", { name: "Bookings" });

    expect(bookings.contains(closingDate())).toBe(true);
    expect(bookings.contains(closingTime())).toBe(true);
    expect(within(bookings).queryByLabelText("Time zone")).toBeNull();
    within(dates).getByRole("combobox", { name: "Time zone" });
    expect(dates.nextElementSibling).toBe(bookings);
    expect(bookings.nextElementSibling).toBe(
      screen.getByRole("region", { name: "Delete event" })
    );
  });

  it("changes when bookings close from the general page", async () => {
    renderWithRouter(<SettingsForm event={meetsInPerson()} page="general" />);
    const save = await saveButton();
    expect(closingDate().textContent).toBe("08/01/2027");
    expect(closingTime().value).toBe("18:00");

    fireEvent.click(closingDate());
    fireEvent.click(dayIn(await screen.findByRole("grid"), 7));
    typeClosingTime("12:30");
    fireEvent.click(save);

    expect(await saved()).toEqual({
      ...SAVED,
      bulkDeadline: "2027-01-07T12:30",
    });
  });

  it("clears when bookings close from the general page", async () => {
    renderWithRouter(<SettingsForm event={meetsInPerson()} page="general" />);
    const save = await saveButton();

    await clearClosingDate();
    fireEvent.click(save);

    expect(await saved()).toEqual({ ...SAVED, bulkDeadline: null });
  });

  it("refuses hours that end before they start on a longer event, beside the end time", async () => {
    renderWithRouter(
      <SettingsForm
        event={eventFixture({
          endTime: "17:00",
          startTime: "09:00",
        })}
        page="general"
      />
    );
    const save = await saveButton();

    typeTime("End time", "08:00");
    fireEvent.click(save);

    await screen.findByText("End after the start time");
    expect(isInvalid(timeInput("End time"))).toBe(true);
    expect(update).not.toHaveBeenCalled();
  });

  it("offers Save while another interview length is still being typed", async () => {
    renderWithRouter(<SettingsForm event={eventFixture()} page="interviews" />);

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
      <SettingsForm
        event={eventFixture({ slotMinutes: 50 })}
        page="interviews"
      />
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
      <SettingsForm
        event={eventFixture({ slotMinutes: 50 })}
        page="interviews"
      />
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

  it("puts the saved name back when changes are discarded", async () => {
    renderWithRouter(<SettingsForm event={eventFixture()} page="general" />);

    const name = await screen.findByLabelText("Event name");
    fireEvent.change(name, { target: { value: "Robotics 2027" } });
    fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));

    await waitFor(() => {
      expect(name).toHaveProperty("value", "Robotics Society Recruitment");
    });
  });

  it.each(PAGES)(
    "shows only the $page settings, in order, with their help",
    async ({ helps, page, settings }) => {
      renderWithRouter(<SettingsForm event={meetsInPerson()} page={page} />);
      await saveButton();

      expect(shownSettings()).toEqual(settings);
      for (const help of helps) {
        screen.getByText(help);
      }
      for (const name of ["Event", "Interviews", "Booking", "Panels"]) {
        expect(screen.queryByRole("group", { name })).toBeNull();
      }
      expect(
        screen.queryByRole("button", { name: "More settings" })
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Connect Google Calendar" })
      ).toBeNull();
    }
  );

  it("gives a host the general settings without deleting the event", async () => {
    renderWithRouter(
      <SettingsForm event={eventFixture({ role: "host" })} page="general" />
    );
    await saveButton();

    expect(shownSettings()).toEqual([
      "Event name",
      "Start date",
      "End date",
      "Start time",
      "End time",
      "Time zone",
      "Bookings close on",
    ]);
    expect(screen.queryByText("Delete this event for everyone")).toBeNull();
  });

  it("greys out the room setting for an online event, saying why", async () => {
    renderWithRouter(
      <SettingsForm
        event={eventFixture({ format: "online" })}
        page="interviews"
      />
    );
    await saveButton();

    expect(shownSettings()).toEqual(settingsOn("interviews"));
    expect(isDisabled(needsRoom(false))).toBe(true);
    screen.getByText("Online events don't use rooms.");
  });

  it("turns the room setting off when the format becomes online", async () => {
    renderWithRouter(
      <SettingsForm event={meetsInPerson()} page="interviews" />
    );
    await saveButton();
    expect(isDisabled(needsRoom(true))).toBe(false);

    fireEvent.click(screen.getByRole("radio", { name: "Online" }));
    await waitFor(() => {
      expect(isDisabled(needsRoom(false))).toBe(true);
    });
    fireEvent.click(await saveButton());

    expect(await saved()).toEqual({
      ...SAVED,
      format: "online",
      requireRoom: false,
    });
  });

  describe.each([
    { mode: "immediate", other: "bulk", pickOther: MANUALLY },
    { mode: "bulk", other: "immediate", pickOther: EACH_BOOKING },
  ] as const)(
    "when bookings close, in $mode mode",
    ({ mode, other, pickOther }) => {
      const DEADLINE = new Date("2027-01-08T10:00:00Z");

      const openBooking = async (
        overrides: Parameters<typeof eventFixture>[0] = {}
      ) => {
        renderWithRouter(
          <SettingsForm
            // Guests can change a booking, so late changes can be allowed.
            event={eventFixture({ mode, verifyEmail: true, ...overrides })}
            page="booking"
          />
        );

        return await saveButton();
      };

      it("is optional", async () => {
        const save = await openBooking();
        expect(closingDate().textContent).toBe("Pick a date");
        expect(isTimeDisabled()).toBe(true);
        expect(queryClear()).toBeNull();
        expect(queryLateChanges()).toBeNull();

        fireEvent.change(screen.getByLabelText("Teams a guest can pick"), {
          target: { value: "2" },
        });
        fireEvent.click(save);

        expect(await saved()).toMatchObject({
          bulkDeadline: null,
          maxTeams: 2,
          mode,
        });
      });

      it("stays as it was when the drafting changes", async () => {
        const save = await openBooking({ bulkDeadline: DEADLINE });
        expect(closingDate().textContent).toBe("08/01/2027");
        expect(isTimeDisabled()).toBe(false);

        fireEvent.click(screen.getByRole("radio", { name: pickOther }));
        fireEvent.click(save);

        expect(await saved()).toMatchObject({
          bulkDeadline: "2027-01-08T18:00",
          mode: other,
        });
      });

      it("stays empty when the drafting changes", async () => {
        const save = await openBooking();
        closingDate();

        fireEvent.click(screen.getByRole("radio", { name: pickOther }));
        fireEvent.click(save);

        expect(await saved()).toMatchObject({
          bulkDeadline: null,
          mode: other,
        });
      });

      it("can be cleared, taking late changes off the page", async () => {
        const save = await openBooking({ bulkDeadline: DEADLINE });
        lateChanges();

        await clearClosingDate();
        expect(queryLateChanges()).toBeNull();
        fireEvent.click(save);

        expect(await saved()).toMatchObject({ bulkDeadline: null, mode });
      });

      it.each([true, false])(
        "lets late changes be switched from %s",
        async (allowLateChanges) => {
          const save = await openBooking({
            allowLateChanges,
            bulkDeadline: DEADLINE,
          });
          expect(lateChanges().getAttribute("aria-checked")).toBe(
            String(allowLateChanges)
          );

          fireEvent.click(lateChanges());
          fireEvent.click(save);

          expect(await saved()).toMatchObject({
            allowLateChanges: !allowLateChanges,
            bulkDeadline: "2027-01-08T18:00",
            mode,
          });
        }
      );
    }
  );

  it("leaves the email settings out when only invited people can book", async () => {
    renderWithRouter(
      <SettingsForm
        event={eventFixture({ access: "invite_only" })}
        page="booking"
      />
    );
    await saveButton();

    expect(shownSettings()).toEqual([
      "Who can book",
      "Teams a guest can pick",
      "When meetings are drafted",
      "Bookings close on",
    ]);
  });

  it.each([
    {
      label: "Event name",
      message: "Give your event a name",
      page: "general",
      value: " ",
    },
    {
      label: "Hosts per team",
      message: "Ask for at least one host per team",
      page: "interviews",
      value: "0",
    },
    {
      label: "Guests per meeting",
      message: "Allow at least one guest per meeting",
      page: "interviews",
      value: "0",
    },
    {
      label: "Teams a guest can pick",
      message: "Let guests pick at least one team",
      page: "booking",
      value: "0",
    },
  ] as const)(
    "refuses a wrong $label on the $page page",
    async ({ label, message, page, value }) => {
      renderWithRouter(<SettingsForm event={meetsInPerson()} page={page} />);
      const save = await saveButton();
      expect(shownSettings()).toEqual(settingsOn(page));

      fireEvent.change(screen.getByLabelText(label), { target: { value } });
      fireEvent.click(save);

      await screen.findByText(message);
      expect(update).not.toHaveBeenCalled();
    }
  );

  describe.each(PAGES)(
    "on the $page page",
    ({ edit, edited, page, settings }) => {
      const open = async () => {
        const { router } = renderWithRouter(
          <SettingsForm event={meetsInPerson()} page={page} />
        );
        const save = await saveButton();
        expect(shownSettings()).toEqual(settings);

        return { router, save };
      };

      it("sends its edits with the saved values of every other setting", async () => {
        const { save } = await open();

        edit();
        fireEvent.click(save);

        expect(await saved()).toEqual({ ...SAVED, ...edited });
      });

      it("keeps whether guests can make changes as it is, whatever else is edited", async () => {
        renderWithRouter(
          <SettingsForm
            event={{
              ...meetsInPerson(),
              allowLateChanges: true,
              changeScope: "nothing",
            }}
            page={page}
          />
        );
        const save = await saveButton();

        edit();
        fireEvent.click(save);

        expect(await saved()).toEqual({
          ...SAVED,
          ...edited,
          allowLateChanges: true,
          changeScope: "nothing",
        });
      });

      it("only offers Save once something has changed, until it is discarded", async () => {
        const { save } = await open();
        expect(save).toHaveProperty("disabled", true);

        edit();
        await waitFor(() => {
          expect(save).toHaveProperty("disabled", false);
        });
        fireEvent.click(
          screen.getByRole("button", { name: "Discard changes" })
        );

        await waitFor(() => {
          expect(save).toHaveProperty("disabled", true);
        });
        expect(shownSettings()).toEqual(settings);
        expect(update).not.toHaveBeenCalled();
      });

      it("asks before leaving with unsaved changes", async () => {
        const { router } = await open();

        edit();
        act(() => {
          router.navigate({ to: "/events" });
        });

        await screen.findByRole("alertdialog", {
          name: "Leave without saving?",
        });
        fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));

        await waitFor(() => {
          expect(screen.queryByRole("alertdialog")).toBeNull();
        });
        expect(router.state.location.pathname).toBe("/");
      });
    }
  );
});
