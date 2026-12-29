import { useQuery } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { EventDetail } from "@/routes/_auth/events/$eventId/-components/event-detail";
import { RoomsSection } from "@/routes/_auth/events/$eventId/settings/rooms/-components/rooms-section";

import {
  cachedList,
  neverSettles,
  refusedLater,
} from "../../../../../../../cached-list";
import {
  clockInput,
  clockOptions,
  clockValue,
  leaveClock,
  openClock,
  optionNamesIn,
  pickClock,
  pressEnter,
  typeClock,
} from "../../../../../../../clock-combobox";
import { follows } from "../../../../../../../components/booking/question-queries";
import { waitForLoadedCode } from "../../../../../../../loaded-code";
import { renderWithPreferences } from "../../../../../../../render-with-preferences";
import { renderWithRouter } from "../../../../../../../render-with-router";
import { stubPhone } from "../../../../../../../stub-phone";
import { eventFixture } from "../../../-components/event-fixture";

const { calls } = vi.hoisted(() => ({
  calls: {
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    setBlocks: vi.fn(),
  },
}));
const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: toastError } }));

// The viewer's own zone, which is not the event's unless a test says so.
const { viewer } = vi.hoisted(() => ({
  viewer: { timeZone: "America/New_York" },
}));

vi.mock("@/lib/local-time-zone", () => ({
  localTimeZone: () => viewer.timeZone,
}));

vi.mock("@/utils/orpc", () => {
  const mutation = (fn: unknown) => ({
    mutationOptions: (options: object) => ({ ...options, mutationFn: fn }),
  });

  return {
    orpc: {
      room: {
        create: mutation(calls.create),
        update: mutation(calls.update),
        delete: mutation(calls.delete),
        list: { key: () => ["room", "list"] },
      },
      availabilityBlock: {
        set: mutation(calls.setBlocks),
        list: { key: () => ["availabilityBlock", "list"] },
      },
      meetingEdit: { options: { key: () => ["meetingEdit", "options"] } },
      event: { dashboard: { key: () => ["event", "dashboard"] } },
    },
  };
});

const EVENT_ID = "evt_01jh0000000000000000000000";
const ROOM_REQUIRED = /only offered times when a room is free/u;
const EMPTY_HINT =
  "Add the rooms your meetings can use, then mark when each one is free.";
const ONLINE = "This event is online";
const ONLINE_HINT =
  "Online events don't use rooms. Switch to In person or Hybrid to use them.";
const WIDTHS = [
  ["a wide screen", () => undefined],
  ["a phone", stubPhone],
] as const;

const inPersonEvent = (overrides: Partial<EventDetail> = {}): EventDetail =>
  eventFixture({ format: "in_person", ...overrides });

const room = {
  eventId: EVENT_ID,
  id: "room_01jh0000000000000000000001",
  name: "Seminar Room 1",
};

const renderSection = (
  rooms = [room],
  requireRoom = false,
  queryClient = cachedList(["room", "list"], rooms).queryClient,
  event: EventDetail = inPersonEvent()
) =>
  renderWithRouter(
    <RoomsSection event={event} requireRoom={requireRoom} rooms={rooms} />,
    "/",
    queryClient
  );

const lab = {
  eventId: EVENT_ID,
  id: "room_01jh0000000000000000000002",
  name: "Lab 2",
};

// The rooms as their page reads them, so a new one shows before the server answers.
const RoomsPage = ({ load }: { load: () => (typeof lab)[] }) => {
  const { data = [] } = useQuery({
    queryFn: load,
    queryKey: ["room", "list", { input: {} }],
    staleTime: Number.POSITIVE_INFINITY,
  });

  return (
    <RoomsSection event={inPersonEvent()} requireRoom={false} rooms={data} />
  );
};

const openAddRoom = async (): Promise<HTMLElement> => {
  fireEvent.click(await screen.findByRole("button", { name: "Add room" }));
  await waitForLoadedCode();

  return await screen.findByRole("dialog", { name: "Add a room" });
};

const submitRoom = (dialog: HTMLElement, name = "Lab 2") => {
  fireEvent.change(within(dialog).getByLabelText("Room name"), {
    target: { value: name },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Add room" }));
};

const daysGroup = (dialog: HTMLElement): HTMLElement =>
  within(dialog).getByRole("group", { name: "Days" });

const dayTexts = (dialog: HTMLElement): (string | null)[] =>
  within(daysGroup(dialog))
    .getAllByRole("button")
    .map((day) => day.textContent);

const pressedDays = (dialog: HTMLElement): (string | null)[] =>
  within(daysGroup(dialog))
    .queryAllByRole("button", { pressed: true })
    .map((day) => day.textContent);

const pressDays = (dialog: HTMLElement, days: string[]) => {
  for (const name of days) {
    fireEvent.click(within(daysGroup(dialog)).getByRole("button", { name }));
  }
};

// The blocks sent, once they have been.
const sentBlocks = async (): Promise<{ endsAt: Date; startsAt: Date }[]> => {
  await waitFor(() => {
    expect(calls.setBlocks).toHaveBeenCalledOnce();
  });

  return calls.setBlocks.mock.calls[0]?.[0].blocks;
};

const blockOn = (day: string, from = "09:00", to = "17:00") => ({
  startsAt: new Date(`${day}T${from}:00+08:00`),
  endsAt: new Date(`${day}T${to}:00+08:00`),
});

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WORKING_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const HOURS_IN_DAY = 24;
const MAX_BLOCKS = 500;
const NOTE = "Times are in Asia/Singapore. You can fine-tune them later.";
const NEVER_BOOKED = "A room with no time marked is never booked.";
const COULD_NOT_SAVE_TIMES =
  "Room added, but we couldn't save its availability. Set it from the room's page.";

describe("RoomsSection", () => {
  beforeEach(() => {
    viewer.timeZone = "America/New_York";
    toastError.mockReset();
    for (const fn of Object.values(calls)) {
      fn.mockReset().mockResolvedValue({});
    }
    calls.create.mockResolvedValue(lab);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(WIDTHS)(
    "says there are no rooms yet, what to do, and offers one way to add one, on %s",
    async (_width, setWidth) => {
      setWidth();
      renderSection([]);

      const title = await screen.findByText("No rooms yet");
      const hint = screen.getByText(EMPTY_HINT);
      // Finding one by role also means there is no second button.
      const add = screen.getByRole("button", { name: "Add room" });
      expect(follows(title, hint)).toBe(true);
      expect(follows(hint, add)).toBe(true);
    }
  );

  it.each(WIDTHS)(
    "keeps the dialog open while the first room is listed but not yet saved, on %s",
    async (_width, setWidth) => {
      setWidth();
      const server = refusedLater(
        new Error("[room] This event already has a room with that name")
      );
      const saved = Promise.withResolvers<typeof lab>();
      calls.create
        .mockImplementationOnce(server.call)
        .mockImplementationOnce(() => saved.promise);
      let stored: (typeof lab)[] = [];
      const { queryClient } = cachedList(["room", "list"], stored);
      const openDialog = () =>
        screen.getByRole("dialog", { name: "Add a room" });
      renderWithRouter(<RoomsPage load={() => stored} />, "/", queryClient);

      await screen.findByText("No rooms yet");
      submitRoom(await openAddRoom());
      await screen.findByText("Lab 2");
      openDialog();

      server.refuse();
      await within(openDialog()).findByText(
        "This event already has a room with that name"
      );
      await screen.findByText("No rooms yet");

      submitRoom(openDialog());
      await screen.findByText("Lab 2");
      openDialog();

      stored = [lab];
      saved.resolve(lab);
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });
      expect(calls.setBlocks).toHaveBeenCalledOnce();
      screen.getByText("Lab 2");
      screen.getByRole("button", { name: "Add room" });
    }
  );

  it("says guests are only offered slots with a free room when one is required", async () => {
    renderSection([], true);

    await screen.findByText(ROOM_REQUIRED);
  });

  it("adds a room from a dialog", async () => {
    renderSection([]);

    fireEvent.click(await screen.findByRole("button", { name: "Add room" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a room" });
    await waitForLoadedCode();
    fireEvent.change(within(dialog).getByLabelText("Room name"), {
      target: { value: "Lab 2" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add room" }));

    await waitFor(() => {
      expect(calls.create.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        name: "Lab 2",
      });
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  describe("a new room's availability", () => {
    it("starts as 09:00 to 17:00, Monday to Friday", async () => {
      renderSection([]);

      const dialog = await openAddRoom();

      const choice = within(dialog).getByRole("radiogroup", {
        name: "Availability",
      });
      within(choice).getByRole("radio", {
        name: "Same hours each day",
        checked: true,
      });
      within(choice).getByRole("radio", { name: "Set later", checked: false });
      expect(await clockValue("From hour")).toBe("09");
      expect(await clockValue("From minute")).toBe("00");
      expect(await clockValue("To hour")).toBe("17");
      expect(await clockValue("To minute")).toBe("00");
      expect(dayTexts(dialog)).toEqual(WEEK);
      expect(pressedDays(dialog)).toEqual(WEEK.slice(0, 5));
      within(daysGroup(dialog)).getByRole("button", { name: "Monday" });
      within(dialog).getByText(NOTE);
    });

    it("does not name the time zone to somebody already in it", async () => {
      viewer.timeZone = "Asia/Singapore";
      renderSection([]);

      const dialog = await openAddRoom();

      within(dialog).getByText("You can fine-tune them later.");
    });

    it.each([
      {
        hours: { startTime: "10:30", endTime: "18:15" },
        shown: "10:30 to 18:15",
      },
      { hours: { startTime: null, endTime: "16:00" }, shown: "09:00 to 16:00" },
      // Only quarter hours are on offer.
      {
        hours: { startTime: "10:20", endTime: "18:00" },
        shown: "09:00 to 18:00",
      },
      // Not 17:30 to 17:00.
      { hours: { startTime: "17:30", endTime: null }, shown: "09:00 to 17:00" },
    ])(
      "starts as $shown for an event with working hours of $hours.startTime to $hours.endTime",
      async ({ hours, shown }) => {
        renderSection([], false, undefined, inPersonEvent(hours));

        await openAddRoom();

        const from = `${await clockValue("From hour")}:${await clockValue("From minute")}`;
        const to = `${await clockValue("To hour")}:${await clockValue("To minute")}`;
        expect(`${from} to ${to}`).toBe(shown);
      }
    );

    it("saves those hours on each chosen day of the event", async () => {
      renderSection([]);

      submitRoom(await openAddRoom());

      await sentBlocks();
      expect(calls.create.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        name: "Lab 2",
      });
      expect(calls.setBlocks.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        owner: { roomId: lab.id },
        blocks: [
          "2027-01-11",
          "2027-01-12",
          "2027-01-13",
          "2027-01-14",
          "2027-01-15",
          "2027-01-18",
          "2027-01-19",
          "2027-01-20",
          "2027-01-21",
          "2027-01-22",
        ].map((day) => blockOn(day)),
      });
    });

    it("saves the hours and days picked", async () => {
      renderSection([]);

      const dialog = await openAddRoom();
      await pickClock("From hour", "13");
      await pickClock("From minute", "15");
      await pickClock("To hour", "18");
      await pickClock("To minute", "45");
      pressDays(dialog, [...WORKING_WEEK, "Sunday"]);
      submitRoom(dialog);

      expect(await sentBlocks()).toEqual([
        blockOn("2027-01-10", "13:15", "18:45"),
        blockOn("2027-01-17", "13:15", "18:45"),
      ]);
    });

    it("offers every hour, in quarter hours", async () => {
      renderSection([]);

      await openAddRoom();

      const hours = await clockOptions("From hour");
      expect(hours).toHaveLength(HOURS_IN_DAY);
      expect([hours.at(0), hours.at(-1)]).toEqual(["00", "23"]);
      expect(await clockOptions("To minute")).toEqual(["00", "15", "30", "45"]);
    });

    it("takes typed hours and minutes, without sending the form on Enter", async () => {
      renderSection([]);

      const dialog = await openAddRoom();
      fireEvent.change(within(dialog).getByLabelText("Room name"), {
        target: { value: "Lab 2" },
      });
      await typeClock("From hour", "8");
      await pressEnter("From hour");
      await typeClock("From minute", "3");
      await pressEnter("From minute");
      await typeClock("To hour", "18");
      await leaveClock("To hour");

      expect(await clockValue("From hour")).toBe("08");
      expect(await clockValue("From minute")).toBe("30");
      expect(await clockValue("To hour")).toBe("18");
      screen.getByRole("dialog", { name: "Add a room" });
      expect(calls.create).not.toHaveBeenCalled();

      submitRoom(dialog);
      const [first] = await sentBlocks();
      expect(first).toEqual(blockOn("2027-01-11", "08:30", "18:00"));
    });

    it.each([
      ["1", ["01", ...Array.from({ length: 10 }, (_, i) => String(10 + i))]],
      ["9", ["09"]],
      ["0", Array.from({ length: 10 }, (_, i) => `0${i}`)],
      ["2", ["02", "20", "21", "22", "23"]],
    ])(
      "narrows the hours to those starting with %s",
      async (text, expected) => {
        renderSection([]);

        await openAddRoom();
        await typeClock("From hour", text);

        expect(optionNamesIn(await screen.findByRole("listbox"))).toEqual(
          expected
        );
      }
    );

    it("says when nothing matches", async () => {
      renderSection([]);

      await openAddRoom();
      await typeClock("From hour", "99");

      await screen.findByText("No match.");
      expect(screen.queryByRole("option")).toBeNull();
    });

    it.each([
      { hours: "numeric", timeFormat: "24h" },
      { hours: null, timeFormat: "12h" },
    ] as const)(
      "asks for a number keypad where only digits are needed in $timeFormat",
      async ({ hours, timeFormat }) => {
        renderWithPreferences(
          <RoomsSection
            event={inPersonEvent()}
            requireRoom={false}
            rooms={[]}
          />,
          { timeFormat }
        );

        await openAddRoom();

        const minute = await clockInput("From minute");
        const hour = await clockInput("From hour");
        expect(minute.getAttribute("inputmode")).toBe("numeric");
        expect(hour.getAttribute("inputmode") === "numeric").toBe(
          hours === "numeric"
        );
      }
    );

    describe("typed in 12-hour time", () => {
      const openInTwelveHour = async () => {
        renderWithPreferences(
          <RoomsSection
            event={inPersonEvent()}
            requireRoom={false}
            rooms={[]}
          />,
          { timeFormat: "12h" }
        );

        return await openAddRoom();
      };

      it.each([
        ["2pm", ["2 pm"]],
        ["2 PM", ["2 pm"]],
        ["2", ["2 am", "2 pm"]],
        ["14", ["2 pm"]],
        ["23", ["11 pm"]],
        ["0", ["12 am"]],
        ["00", ["12 am"]],
      ])("finds the hours for %s", async (text, expected) => {
        await openInTwelveHour();
        await typeClock("From hour", text);

        expect(optionNamesIn(await screen.findByRole("listbox"))).toEqual(
          expected
        );
      });

      it.each([
        ["14", "2 pm"],
        ["2pm", "2 pm"],
        ["0", "12 am"],
        // Both 2 am and 2 pm are on offer, so the last choice stays.
        ["2", "9 am"],
      ])("leaves %s as %s", async (text, expected) => {
        await openInTwelveHour();
        await typeClock("From hour", text);
        await leaveClock("From hour");

        await waitFor(async () => {
          expect(await clockValue("From hour")).toBe(expected);
        });
      });
    });

    it("lists every hour again once one is chosen by typing", async () => {
      renderSection([]);

      await openAddRoom();
      await typeClock("From hour", "13");
      await pressEnter("From hour");

      expect(optionNamesIn(await openClock("From hour"))).toHaveLength(
        HOURS_IN_DAY
      );
    });

    it("takes a To of 00:00 as the end of the day", async () => {
      renderSection(
        [],
        false,
        undefined,
        inPersonEvent({ endsOn: "2027-01-11" })
      );

      const dialog = await openAddRoom();
      await pickClock("To hour", "00");
      submitRoom(dialog);

      expect(await sentBlocks()).toEqual([
        {
          startsAt: new Date("2027-01-11T09:00:00+08:00"),
          endsAt: new Date("2027-01-12T00:00:00+08:00"),
        },
      ]);
    });

    it("offers only the weekdays the event has, all pressed when none is a working day", async () => {
      renderSection(
        [],
        false,
        undefined,
        inPersonEvent({ endsOn: "2027-01-10" })
      );

      const dialog = await openAddRoom();

      expect(dayTexts(dialog)).toEqual(["Sat", "Sun"]);
      expect(pressedDays(dialog)).toEqual(["Sat", "Sun"]);
    });

    it("follows the person's week order and 12-hour time", async () => {
      renderWithPreferences(
        <RoomsSection event={inPersonEvent()} requireRoom={false} rooms={[]} />,
        { timeFormat: "12h", weekStart: "sunday" }
      );

      const dialog = await openAddRoom();

      expect(dayTexts(dialog)).toEqual(["Sun", ...WEEK.slice(0, 6)]);
      expect(await clockValue("From hour")).toBe("9 am");
      expect(await clockValue("To hour")).toBe("5 pm");
    });

    it("covers 28 days of an event with no end date", async () => {
      renderSection([], false, undefined, inPersonEvent({ endsOn: null }));

      const dialog = await openAddRoom();
      pressDays(dialog, ["Saturday", "Sunday"]);
      submitRoom(dialog);

      const blocks = await sentBlocks();
      expect(blocks).toHaveLength(28);
      expect(blocks.at(-1)).toEqual(blockOn("2027-02-05"));
    });

    it("sends the first 500 days of a longer event", async () => {
      renderSection(
        [],
        false,
        undefined,
        inPersonEvent({ endsOn: "2029-01-09" })
      );

      const dialog = await openAddRoom();
      pressDays(dialog, ["Saturday", "Sunday"]);
      submitRoom(dialog);

      const blocks = await sentBlocks();
      expect(blocks).toHaveLength(MAX_BLOCKS);
      expect(blocks[0]).toEqual(blockOn("2027-01-09"));
      expect(blocks.at(-1)).toEqual(blockOn("2028-05-22"));
    });

    it("can be left for later", async () => {
      renderSection([]);

      const dialog = await openAddRoom();
      fireEvent.click(within(dialog).getByRole("radio", { name: "Set later" }));

      within(dialog).getByText(NEVER_BOOKED);
      expect(within(dialog).queryByRole("combobox")).toBeNull();
      expect(within(dialog).queryByRole("group", { name: "Days" })).toBeNull();
      expect(within(dialog).queryByText(NOTE)).toBeNull();
      submitRoom(dialog);

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });
      expect(calls.create).toHaveBeenCalledOnce();
      expect(calls.setBlocks).not.toHaveBeenCalled();
    });

    it.each([
      ["the same as", "09"],
      ["before", "08"],
    ])("refuses an end time %s the start", async (_case, hour) => {
      renderSection([]);

      const dialog = await openAddRoom();
      await pickClock("To hour", hour);
      submitRoom(dialog);

      await within(dialog).findByText("Choose an end time after the start.");
      expect(calls.create).not.toHaveBeenCalled();
      expect(calls.setBlocks).not.toHaveBeenCalled();
    });

    it("refuses no days at all", async () => {
      renderSection([]);

      const dialog = await openAddRoom();
      pressDays(dialog, WORKING_WEEK);
      submitRoom(dialog);

      await within(dialog).findByText("Choose at least one day.");
      expect(calls.create).not.toHaveBeenCalled();
      expect(calls.setBlocks).not.toHaveBeenCalled();
    });

    it("keeps the dialog open until the availability is saved", async () => {
      let finish = (): void => undefined;
      calls.setBlocks.mockImplementation(
        () =>
          new Promise((resolve) => {
            finish = () => {
              resolve([]);
            };
          })
      );
      renderSection([]);

      submitRoom(await openAddRoom());
      await sentBlocks();
      screen.getByRole("dialog", { name: "Add a room" });
      finish();

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });
    });

    it("refreshes the rooms, their blocks and what meetings could change to", async () => {
      const { queryClient } = cachedList(["room", "list"], []);
      const keys = [
        ["room", "list"],
        ["availabilityBlock", "list"],
        ["meetingEdit", "options"],
      ];
      for (const key of keys) {
        queryClient.setQueryData(key, []);
      }
      renderSection([], false, queryClient);

      submitRoom(await openAddRoom());

      await waitFor(() => {
        expect(
          keys.map((key) => queryClient.getQueryState(key)?.isInvalidated)
        ).toEqual([true, true, true]);
      });
    });

    it("keeps the room, and says so, when its availability is not saved", async () => {
      calls.setBlocks.mockRejectedValue(new Error("Refused"));
      renderSection([]);

      submitRoom(await openAddRoom());

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });
      expect(toastError).toHaveBeenCalledExactlyOnceWith(COULD_NOT_SAVE_TIMES);
      expect(calls.create).toHaveBeenCalledOnce();
    });

    it("saves no availability for a room that was not added, until a retry works", async () => {
      calls.create.mockRejectedValueOnce(
        new Error("[room] This event already has a room with that name")
      );
      renderSection([]);

      const dialog = await openAddRoom();
      submitRoom(dialog);
      await within(dialog).findByText(
        "This event already has a room with that name"
      );
      expect(calls.setBlocks).not.toHaveBeenCalled();

      submitRoom(dialog, "Lab 3");
      await sentBlocks();
      expect(calls.create).toHaveBeenCalledTimes(2);
    });
  });

  it("links each room to its availability", async () => {
    renderSection();

    const link = await screen.findByRole("link", {
      name: "Set availability for Seminar Room 1",
    });

    expect(link.getAttribute("href")).toBe(
      `/events/${EVENT_ID}/settings/rooms/${room.id}`
    );
  });

  it("renames a room in place", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("button", { name: "Rename Seminar Room 1" })
    );
    fireEvent.change(screen.getByLabelText("Room name"), {
      target: { value: "Seminar Room 2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(calls.update.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        roomId: room.id,
        name: "Seminar Room 2",
      });
    });
  });

  it("asks before deleting a room", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Seminar Room 1" })
    );
    expect(calls.delete).not.toHaveBeenCalled();

    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete Seminar Room 1?",
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Delete room" })
    );

    await waitFor(() => {
      expect(calls.delete.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        roomId: room.id,
      });
    });
  });

  it("lists a new room before the server answers", async () => {
    calls.create.mockImplementation(neverSettles);
    const { list, queryClient } = cachedList(["room", "list"], []);
    renderSection([], false, queryClient);

    fireEvent.click(await screen.findByRole("button", { name: "Add room" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Room name"), {
      target: { value: "Lab" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add room" }));

    await waitFor(() => {
      expect(list()).toMatchObject([{ eventId: EVENT_ID, name: "Lab" }]);
    });
  });

  it("shows a new name before the server answers", async () => {
    calls.update.mockImplementation(neverSettles);
    const { list, queryClient } = cachedList(["room", "list"], [room]);
    renderSection([room], false, queryClient);

    fireEvent.click(
      await screen.findByRole("button", { name: "Rename Seminar Room 1" })
    );
    fireEvent.change(screen.getByLabelText("Room name"), {
      target: { value: "Seminar Room 2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(list()).toEqual([{ ...room, name: "Seminar Room 2" }]);
    });
  });

  it("drops a room at once, and brings it back if the delete fails", async () => {
    const server = refusedLater();
    calls.delete.mockImplementation(server.call);
    const { list, queryClient } = cachedList(["room", "list"], [room]);
    renderSection([room], false, queryClient);

    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Seminar Room 1" })
    );
    fireEvent.click(await screen.findByRole("button", { name: "Delete room" }));

    await waitFor(() => {
      expect(list()).toEqual([]);
    });
    server.refuse();
    await waitFor(() => {
      expect(list()).toEqual([room]);
    });
  });

  describe.each(WIDTHS)("for an online event, on %s", (_width, setWidth) => {
    beforeEach(() => {
      setWidth();
    });

    const renderOnline = async (rooms = [room]) => {
      renderSection(
        rooms,
        false,
        undefined,
        eventFixture({ format: "online" })
      );

      return await screen.findByText(ONLINE);
    };

    const isReachable = (element: HTMLElement) =>
      element.closest("[inert]") === null;

    it("says why rooms are not used, and where to change that", async () => {
      const title = await renderOnline();

      const hint = screen.getByText(ONLINE_HINT);
      const link = screen.getByRole("link", { name: "Change the format" });
      expect(link.getAttribute("href")).toBe(
        `/events/${EVENT_ID}/settings/interviews`
      );
      expect([title, hint, link].every(isReachable)).toBe(true);
    });

    it("still shows the rooms, with nothing about them to use", async () => {
      await renderOnline();

      expect(isReachable(screen.getByText(room.name))).toBe(false);
      const controls = [
        ...screen.queryAllByRole("button"),
        ...screen.queryAllByRole("link"),
      ].filter(isReachable);
      expect(
        controls.filter(
          (control) =>
            control.outerHTML.includes(room.name) ||
            control.outerHTML.includes(room.id)
        )
      ).toEqual([]);
      expect(
        screen.queryByRole("button", { hidden: true, name: "Add room" })
      ).toBeNull();
    });

    it("shows only that when there are no rooms", async () => {
      await renderOnline([]);

      expect(screen.queryByText("No rooms yet")).toBeNull();
      expect(
        screen.queryByRole("button", { hidden: true, name: "Add room" })
      ).toBeNull();
    });
  });

  describe("on a phone", () => {
    beforeEach(stubPhone);

    it("leads back to the settings list", async () => {
      renderSection();

      const back = await screen.findByRole("link", { name: "Settings" });

      expect(back.getAttribute("href")).toBe(`/events/${EVENT_ID}/settings`);
    });

    it("opens a room's availability from its row", async () => {
      renderSection();

      const link = await screen.findByRole("link", { name: "Seminar Room 1" });

      expect(link.getAttribute("href")).toBe(
        `/events/${EVENT_ID}/settings/rooms/${room.id}`
      );
      expect(
        screen.queryByRole("link", {
          name: "Set availability for Seminar Room 1",
        })
      ).toBeNull();
    });

    it("renames and deletes a room from its menu", async () => {
      renderSection();

      fireEvent.click(
        await screen.findByRole("button", {
          name: "Room actions, Seminar Room 1",
        })
      );
      const menu = await screen.findByRole("menu");
      fireEvent.click(within(menu).getByRole("menuitem", { name: "Delete" }));
      await screen.findByRole("alertdialog");
      fireEvent.click(screen.getByRole("button", { name: "Delete room" }));

      await waitFor(() => {
        expect(calls.delete).toHaveBeenCalled();
      });
    });
  });
});
