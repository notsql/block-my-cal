import { QueryClient } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Member } from "@/routes/_auth/events/$eventId/-components/people-types";
import type { Guest } from "@/routes/_auth/events/$eventId/-components/schedule/guest-types";
import type { Meeting } from "@/routes/_auth/events/$eventId/-components/schedule/meeting-types";
import { ScheduleSection } from "@/routes/_auth/events/$eventId/-components/schedule/schedule-section";
import type { ScheduleView } from "@/routes/_auth/events/$eventId/-components/schedule/schedule-view";
import {
  cachedList,
  neverSettles,
  refusedLater,
} from "../../../../../../cached-list";
import { openClock, pickClock } from "../../../../../../clock-combobox";
import { renderWithRouter } from "../../../../../../render-with-router";

import { eventFixture } from "../event-fixture";
import { guestFixture } from "./guest-fixture";
import { EVENT_ID, meetingFixture, teams } from "./meeting-fixture";

const { calls } = vi.hoisted(() => ({
  calls: {
    cancel: vi.fn(),
    clearHost: vi.fn(),
    createRoom: vi.fn(),
    invite: vi.fn(),
    move: vi.fn(),
    options: vi.fn(),
    times: vi.fn(),
    reassign: vi.fn(),
    release: vi.fn(),
    remove: vi.fn(),
    scheduleAll: vi.fn(),
    send: vi.fn(),
    setBlocks: vi.fn(),
    swapHost: vi.fn(),
  },
}));

vi.mock("@/utils/orpc", () => {
  const mutation = (fn: unknown) => ({
    mutationOptions: (options: object) => ({ ...options, mutationFn: fn }),
  });

  return {
    orpc: {
      meeting: {
        cancel: mutation(calls.cancel),
        release: mutation(calls.release),
        scheduleAll: mutation(calls.scheduleAll),
        send: mutation(calls.send),
        list: { key: () => ["meeting", "list"] },
        listMine: { key: () => ["meeting", "listMine"] },
      },
      meetingEdit: {
        clearHost: mutation(calls.clearHost),
        move: mutation(calls.move),
        options: {
          key: () => ["meetingEdit", "options"],
          queryOptions: ({ input }: { input: unknown }) => ({
            queryKey: ["meetingEdit", "options", input],
            queryFn: () => calls.options(input),
          }),
        },
        times: {
          queryOptions: ({ input }: { input: unknown }) => ({
            queryKey: ["meetingEdit", "times", input],
            queryFn: () => calls.times(input),
          }),
        },
        reassign: mutation(calls.reassign),
        swapHost: mutation(calls.swapHost),
      },
      room: {
        create: mutation(calls.createRoom),
        list: { key: () => ["room", "list"] },
      },
      availabilityBlock: {
        set: mutation(calls.setBlocks),
        list: { key: () => ["availabilityBlock", "list"] },
      },
      guest: {
        invite: mutation(calls.invite),
        remove: mutation(calls.remove),
        list: { key: () => ["guest", "list"] },
      },
    },
  };
});

const TIME_ZONE_NOTE = /Times are in Asia\/Singapore\./u;
const HOSTS_TOLD = /hosts/u;
const CANCELLED_EMAIL = /email them that it is cancelled/u;
const ANY_ACTIONS = /(?:Guest|Meeting) actions/u;
const DRAFT_NAME = "Sat 09/01 10:00–10:30";
const SENT_NAME = "Sun 10/01 09:00–09:30";
// Any accessible name at all: a guest's list item has one, a panel seat's has none.
const NAMED = /./u;
const WAITING = /waiting/u;
const EDITABLE = /^(?:Interviewer|Room)/u;
const WHEN = /^When, /u;
const JAN_9 = /January 9th/u;
const JAN_10 = /January 10th/u;
const JAN_11 = /January 11th/u;
const SHOW_ALL = /^Show all/u;
const REMOVE = /^Remove/u;
const SEND = /^Send/u;
const INTERVIEWER = /^Interviewer/u;

const draft = meetingFixture();
const flagged = meetingFixture({
  id: "mtg_01jh0000000000000000000002",
  needsAttention: true,
  startsAt: new Date("2027-01-09T03:00:00Z"),
  endsAt: new Date("2027-01-09T03:30:00Z"),
  guests: [
    {
      acceptedAt: null,
      email: "alan@example.com",
      id: "gst_01jh0000000000000000000002",
      name: "Alan Turing",
    },
  ],
});
const sent = meetingFixture({
  id: "mtg_01jh0000000000000000000003",
  status: "sent",
  sentAt: new Date("2027-01-08T02:00:00Z"),
  startsAt: new Date("2027-01-10T01:00:00Z"),
  endsAt: new Date("2027-01-10T01:30:00Z"),
  format: "in_person",
  room: { id: "room_01jh0000000000000000000001", name: "Seminar Room 1" },
  hosts: [
    {
      email: "host@example.com",
      memberId: "mbr_01jh0000000000000000000001",
      name: "Hedy Lamarr",
    },
    {
      email: "second@example.com",
      memberId: "mbr_01jh0000000000000000000002",
      name: null,
    },
  ],
  guests: [
    {
      acceptedAt: new Date("2027-01-08T03:00:00Z"),
      email: "ada@example.com",
      id: "gst_01jh0000000000000000000003",
      name: "Ada Lovelace",
    },
  ],
});

const grace = guestFixture({ meetingId: draft.id, status: "drafted" });
const alan = guestFixture({
  email: "alan@example.com",
  id: "gst_01jh0000000000000000000002",
  meetingId: flagged.id,
  name: "Alan Turing",
  status: "drafted",
});
const ada = guestFixture({
  email: "ada@example.com",
  id: "gst_01jh0000000000000000000003",
  meetingId: sent.id,
  name: "Ada Lovelace",
  status: "accepted",
});
const linus = guestFixture({
  email: "linus@example.com",
  id: "gst_01jh0000000000000000000004",
  name: "Linus Torvalds",
});

const HEDY = "mbr_01jh0000000000000000000001";
const KATHERINE = "mbr_01jh0000000000000000000003";
const SEMINAR_ROOM = "room_01jh0000000000000000000001";
const LECTURE_THEATRE = "room_01jh0000000000000000000002";

// What each meeting could change to: the draft could also be at 14:00, with Hedy or
// Katherine free; the sent meeting at 11:00, with only the Seminar Room free.
const meetingOptions = [
  {
    meetingId: draft.id,
    startsAts: [draft.startsAt, new Date("2027-01-09T06:00:00Z")],
    hostIds: [HEDY, KATHERINE],
    roomIds: [],
  },
  {
    meetingId: sent.id,
    startsAts: [new Date("2027-01-10T03:00:00Z")],
    hostIds: [HEDY, KATHERINE],
    roomIds: [SEMINAR_ROOM],
  },
];

// When each meeting could be held: the draft at 10:00 or 14:00 on Saturday or 10:00 on
// Sunday; the sent meeting at 09:00 or 11:00 on Sunday.
const availableTimes: Record<string, Date[]> = {
  [draft.id]: [
    draft.startsAt,
    new Date("2027-01-09T06:00:00Z"),
    new Date("2027-01-10T02:00:00Z"),
  ],
  [sent.id]: [sent.startsAt, new Date("2027-01-10T03:00:00Z")],
};

const SOFTWARE = "team_01jh0000000000000000000002";
const MECHANICAL = "team_01jh0000000000000000000001";

const memberFixture = (overrides: Partial<Member>): Member => ({
  allTeams: false,
  email: "member@example.com",
  eventId: EVENT_ID,
  id: "mbr_01jh0000000000000000000009",
  name: null,
  role: "host",
  status: "active",
  teamIds: [SOFTWARE],
  userId: "usr_9",
  ...overrides,
});

const members: Member[] = [
  memberFixture({
    email: "host@example.com",
    id: "mbr_01jh0000000000000000000001",
    name: "Hedy Lamarr",
  }),
  memberFixture({
    allTeams: true,
    email: "second@example.com",
    id: "mbr_01jh0000000000000000000002",
    teamIds: [],
  }),
  memberFixture({
    email: "katherine@example.com",
    id: "mbr_01jh0000000000000000000003",
    name: "Katherine Johnson",
  }),
  memberFixture({
    email: "invited@example.com",
    id: "mbr_01jh0000000000000000000004",
    name: "Not Yet",
    status: "invited",
    userId: null,
  }),
  memberFixture({
    email: "mech@example.com",
    id: "mbr_01jh0000000000000000000005",
    name: "Margaret Hamilton",
    teamIds: [MECHANICAL],
  }),
];

const invited = guestFixture({
  email: "brian@example.com",
  id: "gst_01jh0000000000000000000005",
  name: "",
  slotStarts: [],
  status: "invited",
  submittedAt: null,
  teamIds: [],
});

const waitingGuest = (index: number): Guest =>
  guestFixture({
    email: `guest${index}@example.com`,
    id: `gst_01jh00000000000000000001${String(index).padStart(2, "0")}`,
    name: `Guest ${String(index).padStart(2, "0")}`,
  });

const rooms = [
  {
    eventId: EVENT_ID,
    id: "room_01jh0000000000000000000001",
    name: "Seminar Room 1",
  },
  {
    eventId: EVENT_ID,
    id: "room_01jh0000000000000000000002",
    name: "Lecture Theatre",
  },
];

const renderSection = ({
  event = eventFixture({ format: "hybrid" }),
  guests = [grace, alan, ada, linus],
  meetings = [draft, flagged, sent],
  onViewChange = vi.fn(),
  queryClient = new QueryClient(),
  view = "table",
}: {
  event?: ReturnType<typeof eventFixture>;
  guests?: Guest[];
  meetings?: Meeting[];
  onViewChange?: (view: ScheduleView) => void;
  queryClient?: QueryClient;
  view?: ScheduleView;
} = {}) =>
  renderWithRouter(
    <ScheduleSection
      event={event}
      guests={guests}
      meetings={meetings}
      members={members}
      onViewChange={onViewChange}
      rooms={rooms}
      teams={teams}
      view={view}
    />,
    "/",
    queryClient
  );

const rowOf = async (guestName: string): Promise<HTMLElement> => {
  const row = (await screen.findByText(guestName)).closest("tr");

  if (row === null) {
    throw new Error(`No row for ${guestName}`);
  }

  return row;
};

// Each row's guest cell: their name (tagged with their teams), then their email under it.
const searchFor = async (query: string) => {
  fireEvent.click(await screen.findByRole("button", { name: "Search guests" }));
  fireEvent.change(screen.getByRole("searchbox", { name: "Search guests" }), {
    target: { value: query },
  });
};

const guestCells = (): string[] =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => {
      const [nameLine, email] = row.querySelector("th")?.children ?? [];

      return `${nameLine?.firstElementChild?.textContent ?? ""}${email?.textContent ?? ""}`;
    });

const cell = (guest: Guest): string => `${guest.name}${guest.email}`;

const columnHeadings = (): string[] =>
  screen.getAllByRole("columnheader").map((heading) => heading.textContent);

const optionsOf = (list: HTMLElement): (string | null)[] =>
  within(list)
    .getAllByRole("option")
    .map((option) => option.textContent);

// Opens a cell's select and returns its list once the free choices have loaded.
const openSelect = async (name: string): Promise<HTMLElement> => {
  await waitFor(() => {
    expect(calls.options).toHaveBeenCalled();
  });
  fireEvent.click(await screen.findByRole("combobox", { name }));

  return await screen.findByRole("listbox");
};

// A mouse pick starts on the item, so the press comes before the click.
const press = (item: HTMLElement) => {
  fireEvent.pointerDown(item);
  fireEvent.click(item);
};

const pickOption = async (select: string, option: string) => {
  const list = await openSelect(select);

  press(within(list).getByRole("option", { name: option }));
};

// Busy choices stay hidden until asked for, then can still be picked by hand.
const pickBusyOption = async (select: string, option: string) => {
  const list = await openSelect(select);

  press(within(list).getByRole("option", { name: SHOW_ALL }));
  press(await within(list).findByRole("option", { name: option }));
};

// Opens a meeting's When picker and picks a day, leaving its times showing.
// Pressing the day opens the calendar; pressing the time goes straight to that day's times.
const openWhen = async (meetingName: string, part: "day" | "time") => {
  const trigger = await screen.findByRole("button", {
    name: `When, ${meetingName}`,
  });
  const [dayText = "", dateText = "", timeText = ""] = meetingName.split(" ");

  fireEvent.click(
    within(trigger).getByText(
      part === "day" ? `${dayText} ${dateText}` : timeText
    )
  );

  return await screen.findByRole("dialog");
};

const pickDay = async (meetingName: string, day: RegExp) => {
  await openWhen(meetingName, "day");
  const picker = await screen.findByRole("dialog");
  await waitFor(() => {
    expect(within(picker).getByRole("button", { name: day })).toHaveProperty(
      "disabled",
      false
    );
  });
  fireEvent.click(within(picker).getByRole("button", { name: day }));

  return picker;
};

const setTime = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Set time" }));
};

const chooseAction = async (meetingName: string, action: string) => {
  fireEvent.click(
    await screen.findByRole("button", {
      name: `Meeting actions, ${meetingName}`,
    })
  );
  fireEvent.click(await screen.findByRole("menuitem", { name: action }));
};

describe("ScheduleSection", () => {
  beforeEach(() => {
    for (const fn of Object.values(calls)) {
      fn.mockReset().mockResolvedValue({});
    }
    calls.reassign.mockResolvedValue({ warnings: [] });
    calls.move.mockResolvedValue({ warnings: [] });
    calls.options.mockResolvedValue(meetingOptions);
    calls.times.mockImplementation(
      async ({ meetingId }: { meetingId: string }) =>
        await Promise.resolve(availableTimes[meetingId] ?? [])
    );
    calls.scheduleAll.mockResolvedValue({ scheduled: 1, unplaced: 0 });
    calls.send.mockResolvedValue([]);
  });

  it("gives each guest one row with their meeting's time, interviewers and room", async () => {
    renderSection();

    const row = await rowOf("Ada Lovelace");
    expect(guestCells()).toContain(cell(ada));
    within(row).getByRole("button", { name: `When, ${SENT_NAME}` });
    for (const [select, value] of [
      [`Interviewer 1, ${SENT_NAME}`, "Hedy Lamarr"],
      [`Interviewer 2, ${SENT_NAME}`, "second@example.com"],
      [`Room, ${SENT_NAME}`, "Seminar Room 1"],
    ] as const) {
      within(within(row).getByRole("combobox", { name: select })).getByText(
        value
      );
    }
    within(row).getByText("Confirmed");
    expect(columnHeadings()).toEqual(
      expect.arrayContaining(["Guest", "When", "Panel", "Room", "Status"])
    );
    expect(columnHeadings()).not.toContain("Teams");
    within(row.querySelector("th") ?? row).getByRole("img", {
      name: "Software",
    });
    expect(within(row).queryByText("Software")).toBeNull();
  });

  it("tells how many times a waiting guest picked", async () => {
    renderSection();

    within(await rowOf("Linus Torvalds")).getByText("2 times picked");
  });

  it("puts meetings in time order, then guests still waiting", async () => {
    renderSection();

    await rowOf("Grace Hopper");

    expect(guestCells()).toEqual([grace, alan, ada, linus].map(cell));
    within(await rowOf("Linus Torvalds")).getByText("Waiting for a meeting");
  });

  it("marks a guest booked with All", async () => {
    const all = meetingFixture({ teamIds: [] });
    renderSection({
      guests: [{ ...grace, teamIds: [] }],
      meetings: [all],
    });

    within(await rowOf("Grace Hopper")).getByRole("img", { name: "All" });
  });

  it("marks a guest meeting every team as Every team", async () => {
    const everyTeam = meetingFixture({ teamIds: [MECHANICAL, SOFTWARE] });
    renderSection({
      guests: [grace, { ...linus, teamIds: [MECHANICAL, SOFTWARE] }],
      meetings: [everyTeam],
    });

    within(await rowOf("Grace Hopper")).getByRole("img", {
      name: "Every team",
    });
    within(await rowOf("Linus Torvalds")).getByRole("img", {
      name: "Every team",
    });
    expect(
      within(await rowOf("Grace Hopper")).queryByRole("img", {
        name: "Mechanical",
      })
    ).toBeNull();
  });

  it("drops the room column for online events", async () => {
    renderSection({ event: eventFixture({ format: "online" }) });

    await rowOf("Grace Hopper");
    expect(columnHeadings()).not.toContain("Room");
  });

  it("puts a warning dot beside an interviewer busy at the meeting's time", async () => {
    calls.options.mockResolvedValue([
      { ...meetingOptions[0], hostIds: [KATHERINE] },
      meetingOptions[1],
    ]);
    renderSection();

    await within(await rowOf("Grace Hopper")).findByRole("img", {
      name: "Hedy Lamarr is busy at this time",
    });
    expect(
      within(await rowOf("Ada Lovelace")).queryByRole("img", {
        name: "Hedy Lamarr is busy at this time",
      })
    ).toBeNull();
  });

  it("swaps a busy interviewer's team dot for a busy marker", async () => {
    calls.options.mockResolvedValue([
      { ...meetingOptions[0], hostIds: [KATHERINE] },
      meetingOptions[1],
    ]);
    renderSection();

    const row = await rowOf("Grace Hopper");
    const clear = within(row).getByRole("button", {
      name: `Clear Interviewer, ${DRAFT_NAME}`,
    });
    await within(clear).findByRole("img", {
      name: "Hedy Lamarr is busy at this time",
    });
  });

  it("adds a new room from the room list and moves the meeting into it", async () => {
    const inPerson = meetingFixture({ format: "in_person", room: null });
    let finish = (): void => undefined;
    calls.setBlocks.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = () => {
            resolve([]);
          };
        })
    );
    calls.createRoom.mockResolvedValue({
      eventId: EVENT_ID,
      id: "room_01jh0000000000000000000009",
      name: "Studio",
    });
    renderSection({ guests: [grace], meetings: [inPerson] });

    const list = await openSelect(`Room, ${DRAFT_NAME}`);
    press(within(list).getByRole("option", { name: "Add new room…" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a room" });
    fireEvent.change(within(dialog).getByLabelText("Room name"), {
      target: { value: "Studio" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add room" }));

    await waitFor(() => {
      expect(calls.setBlocks.mock.calls[0]?.[0]).toMatchObject({
        eventId: EVENT_ID,
        owner: { roomId: "room_01jh0000000000000000000009" },
      });
    });
    // Until its availability is saved, the room would not be free for the meeting.
    expect(calls.move).not.toHaveBeenCalled();
    finish();

    await waitFor(() => {
      expect(calls.move.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: inPerson.id,
        startsAt: inPerson.startsAt,
        roomId: "room_01jh0000000000000000000009",
      });
    });
    expect(calls.createRoom.mock.calls[0]?.[0]).toEqual({
      eventId: EVENT_ID,
      name: "Studio",
    });
  });

  it("puts a warning dot beside a room taken at the meeting's time", async () => {
    calls.options.mockResolvedValue([
      meetingOptions[0],
      { ...meetingOptions[1], roomIds: [] },
    ]);
    renderSection();

    await within(await rowOf("Ada Lovelace")).findByRole("img", {
      name: "Seminar Room 1 is busy at this time",
    });
  });

  it("marks a meeting that needs attention with a dot, not a badge", async () => {
    renderSection();

    const row = await rowOf("Alan Turing");
    within(row).getByRole("img", { name: "Needs attention" });
    expect(within(row).queryByText("Needs attention")).toBeNull();
    expect(
      within(await rowOf("Grace Hopper")).queryByRole("img", {
        name: "Needs attention",
      })
    ).toBeNull();
  });

  it("repeats a group meeting on each of its guests' rows", async () => {
    const group = meetingFixture({
      guests: [...draft.guests, ...flagged.guests],
    });
    renderSection({
      guests: [grace, { ...alan, meetingId: group.id }],
      meetings: [group],
    });

    within(await rowOf("Grace Hopper")).getByRole("button", {
      name: `When, ${DRAFT_NAME}`,
    });
    within(await rowOf("Alan Turing")).getByRole("button", {
      name: `When, ${DRAFT_NAME}`,
    });
  });

  it("says there are no guests yet", async () => {
    renderSection({ guests: [], meetings: [] });

    await screen.findByText("No guests yet.");
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("finds guests by name or email", async () => {
    renderSection();

    await searchFor("turing");

    screen.getByText("Alan Turing");
    expect(screen.queryByText("Grace Hopper")).toBeNull();
  });

  it("filters by status, with a count for each", async () => {
    renderSection();

    fireEvent.click(await screen.findByRole("combobox", { name: "Status" }));
    const list = await screen.findByRole("listbox");
    expect(optionsOf(list)).toEqual([
      "All (4)",
      "Invited (0)",
      "Waiting for a meeting (1)",
      "Scheduled (2)",
      "Contacted (0)",
      "Confirmed (1)",
      "No slot found (0)",
      "Cancelled (0)",
    ]);
    press(within(list).getByRole("option", { name: "Scheduled (2)" }));

    await waitFor(() => {
      expect(screen.queryByText("Ada Lovelace")).toBeNull();
    });
    screen.getByText("Grace Hopper");
    screen.getByText("Alan Turing");
  });

  it("says when nothing matches", async () => {
    renderSection();

    await searchFor("nobody");

    screen.getByText("No guests match.");
  });

  it("sends the drafts that are ready, after a warning about emails", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("checkbox", { name: "Select Grace Hopper" })
    );
    fireEvent.click(screen.getByRole("button", { name: "Send 1 meeting" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Send 1 meeting?",
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(calls.send.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingIds: [draft.id],
      });
    });
  });

  it("shows the meeting sent before the server answers", async () => {
    calls.send.mockImplementation(neverSettles);
    const { list, queryClient } = cachedList(["meeting", "list"], [draft]);
    renderSection({ queryClient });

    fireEvent.click(
      await screen.findByRole("checkbox", { name: "Select Grace Hopper" })
    );
    fireEvent.click(screen.getByRole("button", { name: "Send 1 meeting" }));
    fireEvent.click(await screen.findByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(list()).toMatchObject([{ id: draft.id, status: "sent" }]);
    });
  });

  it("sends a draft picked by hand", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("checkbox", { name: "Select Grace Hopper" })
    );
    fireEvent.click(screen.getByRole("button", { name: "Send 1 meeting" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Send",
      })
    );

    await waitFor(() => {
      expect(calls.send).toHaveBeenCalledOnce();
    });
  });

  it("gives every guest a checkbox", async () => {
    renderSection();

    await rowOf("Grace Hopper");

    for (const guest of [grace, alan, ada, linus]) {
      screen.getByRole("checkbox", { name: `Select ${guest.name}` });
    }
  });

  it("selects every guest on the page from the header, then clears them", async () => {
    renderSection();

    const all = await screen.findByRole("checkbox", {
      name: "Select all on this page",
    });
    fireEvent.click(all);

    for (const guest of [grace, alan, ada, linus]) {
      expect(
        screen
          .getByRole("checkbox", { name: `Select ${guest.name}` })
          .getAttribute("aria-checked")
      ).toBe("true");
    }
    screen.getByRole("button", { name: "Remove 4 guests" });

    fireEvent.click(all);

    expect(screen.queryByRole("button", { name: REMOVE })).toBeNull();
  });

  it("shows no selection actions until a guest is ticked", async () => {
    renderSection();

    await rowOf("Grace Hopper");
    expect(screen.queryByRole("button", { name: REMOVE })).toBeNull();
    expect(screen.queryByRole("button", { name: SEND })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Select all drafts" })
    ).toBeNull();
  });

  it("swaps the search, status and view controls for the selection actions while guests are ticked", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("checkbox", { name: "Select Grace Hopper" })
    );

    screen.getByText("1 selected");
    screen.getByRole("button", { name: "Send 1 meeting" });
    expect(screen.queryByRole("button", { name: "Search guests" })).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Status" })).toBeNull();
    expect(screen.queryByRole("tablist", { name: "View" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));

    screen.getByRole("button", { name: "Search guests" });
    screen.getByRole("combobox", { name: "Status" });
    screen.getByRole("tablist", { name: "View" });
  });

  it("shows the search box only once the search button is pressed", async () => {
    renderSection();

    await rowOf("Grace Hopper");
    expect(screen.queryByRole("searchbox")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Search guests" }));

    expect(document.activeElement).toBe(
      screen.getByRole("searchbox", { name: "Search guests" })
    );
  });

  it("leaves a ticked draft that needs attention out of sending", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("checkbox", { name: "Select Alan Turing" })
    );

    expect(screen.queryByRole("button", { name: SEND })).toBeNull();
    screen.getByRole("button", { name: "Remove 1 guest" });
  });

  it("offers only the actions every ticked guest shares", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("checkbox", { name: "Select Grace Hopper" })
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select Alan Turing" })
    );

    expect(screen.queryByRole("button", { name: SEND })).toBeNull();
    screen.getByRole("button", { name: "Remove 2 guests" });
  });

  it("cancels a sent meeting, warning that its hosts are told", async () => {
    renderSection();

    await chooseAction(SENT_NAME, "Cancel meeting");
    const dialog = await screen.findByRole("alertdialog", {
      name: "Cancel this meeting?",
    });
    within(dialog).getByText(HOSTS_TOLD);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Cancel meeting" })
    );

    await waitFor(() => {
      expect(calls.cancel.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: sent.id,
      });
    });
  });

  it("shows the meeting cancelled at once, and back if cancelling fails", async () => {
    const server = refusedLater();
    calls.cancel.mockImplementation(server.call);
    const { list, queryClient } = cachedList(["meeting", "list"], [sent]);
    renderSection({ queryClient });

    await chooseAction(SENT_NAME, "Cancel meeting");
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Cancel meeting",
      })
    );

    await waitFor(() => {
      expect(list()).toMatchObject([{ id: sent.id, status: "cancelled" }]);
    });
    server.refuse();
    await waitFor(() => {
      expect(list()).toEqual([sent]);
    });
  });

  it("releases a guest so they can choose again", async () => {
    renderSection();

    await chooseAction(DRAFT_NAME, "Release Grace Hopper");
    const dialog = await screen.findByRole("alertdialog", {
      name: "Release Grace Hopper?",
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Release guest" })
    );

    await waitFor(() => {
      expect(calls.release.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: draft.id,
        guestId: grace.id,
      });
    });
  });

  it("finds a draft a new panel straight away", async () => {
    renderSection();

    await chooseAction(DRAFT_NAME, "Find a new panel");

    await waitFor(() => {
      expect(calls.reassign.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: draft.id,
      });
    });
  });

  it("has no remove button on each row", async () => {
    renderSection();

    await rowOf("Ada Lovelace");
    expect(
      screen.queryByRole("button", { name: "Remove Ada Lovelace" })
    ).toBeNull();
  });

  describe.each([
    ["invited", "Linus Torvalds"],
    ["submitted", "Linus Torvalds"],
    ["unassigned", "Linus Torvalds"],
    ["cancelled", "Linus Torvalds"],
    ["invited", ""],
  ] as const)("a guest with no meeting (%s, named %j)", (status, name) => {
    const guest = { ...linus, name, status };
    const label = name === "" ? linus.email : name;

    const askToRemove = async (): Promise<HTMLElement> => {
      renderSection({ guests: [guest], meetings: [] });
      fireEvent.click(
        await screen.findByRole("button", { name: `Guest actions, ${label}` })
      );
      const menu = await screen.findByRole("menu");
      expect(
        within(menu)
          .getAllByRole("menuitem")
          .map((item) => item.textContent)
      ).toEqual(["Remove guest"]);
      fireEvent.click(
        within(menu).getByRole("menuitem", { name: "Remove guest" })
      );

      return await screen.findByRole("alertdialog", {
        name: "Remove 1 guest?",
      });
    };

    it("can be removed from a menu on their row", async () => {
      const dialog = await askToRemove();
      expect(calls.remove).not.toHaveBeenCalled();
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Remove guest" })
      );

      await waitFor(() => {
        expect(calls.remove.mock.calls.map(([input]) => input)).toEqual([
          { eventId: EVENT_ID, guestId: guest.id },
        ]);
      });
    });

    it("can be kept after all", async () => {
      const dialog = await askToRemove();
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Keep guest" })
      );

      await waitFor(() => {
        expect(screen.queryByRole("alertdialog")).toBeNull();
      });
      expect(calls.remove).not.toHaveBeenCalled();
    });
  });

  it("gives guests with a meeting only the meeting's menu", async () => {
    renderSection({ guests: [grace, linus], meetings: [draft] });

    await rowOf("Grace Hopper");
    expect(
      screen
        .getAllByRole("button", { name: ANY_ACTIONS })
        .map((button) => button.getAttribute("aria-label"))
    ).toEqual([
      `Meeting actions, ${DRAFT_NAME}`,
      "Guest actions, Linus Torvalds",
    ]);
  });

  it("shows a guest with no name by their email, once", async () => {
    renderSection({ guests: [invited], meetings: [] });

    await screen.findByRole("checkbox", { name: "Select brian@example.com" });
    expect(screen.getAllByText("brian@example.com")).toHaveLength(1);
  });

  it("removes the ticked guests, warning that sent meetings email them", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("checkbox", { name: "Select Ada Lovelace" })
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select Linus Torvalds" })
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove 2 guests" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Remove 2 guests?",
    });
    within(dialog).getByText(CANCELLED_EMAIL);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Remove guests" })
    );

    await waitFor(() => {
      expect(calls.remove.mock.calls.map(([input]) => input)).toEqual([
        { eventId: EVENT_ID, guestId: ada.id },
        { eventId: EVENT_ID, guestId: linus.id },
      ]);
    });
  });

  it("shows hosts only the guests on their meetings, with nothing to change", async () => {
    renderSection({
      event: eventFixture({ role: "host" }),
      meetings: [draft],
    });

    await rowOf("Grace Hopper");
    expect(screen.queryByText("Linus Torvalds")).toBeNull();
    expect(screen.queryByText("Ada Lovelace")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("button", { name: ANY_ACTIONS })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Remove Grace Hopper" })
    ).toBeNull();
  });

  it.each([
    ["an open event", "open"],
    ["an invite-only event", "invite_only"],
  ] as const)("lets organisers invite guests to %s", async (_case, access) => {
    renderSection({ event: eventFixture({ access }) });

    await screen.findByRole("button", { name: "Invite guest" });
  });

  it("offers hosts no invites", async () => {
    renderSection({ event: eventFixture({ role: "host" }) });

    await screen.findByRole("heading", { name: "Schedule" });
    expect(screen.queryByRole("button", { name: "Invite guest" })).toBeNull();
  });

  it("invites a guest by email only", async () => {
    renderSection({
      event: eventFixture({ access: "invite_only" }),
      guests: [],
      meetings: [],
    });

    fireEvent.click(
      await screen.findByRole("button", { name: "Invite guest" })
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Invite a guest",
    });
    expect(within(dialog).getAllByRole("textbox")).toEqual([
      within(dialog).getByLabelText("Email"),
    ]);
    fireEvent.change(within(dialog).getByLabelText("Email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Send invite" })
    );

    await waitFor(() => {
      expect(calls.invite.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        email: "ada@example.com",
      });
    });
  });

  it("keeps a Schedule heading for screen readers, and the time zone in sight", async () => {
    renderSection();

    await screen.findByRole("heading", { level: 2, name: "Schedule" });
    screen.getByText(TIME_ZONE_NOTE);
  });

  it("switches between the table and the calendar", async () => {
    const onViewChange = vi.fn();
    renderSection({ onViewChange });

    const views = await screen.findByRole("tablist", { name: "View" });
    within(views).getByRole("tab", { name: "Table", selected: true });
    fireEvent.click(
      within(views).getByRole("tab", { name: "Calendar", selected: false })
    );

    expect(onViewChange).toHaveBeenCalledExactlyOnceWith("calendar");
  });

  it("shows the meetings of the guests shown on the calendar", async () => {
    renderSection({ view: "calendar" });

    await searchFor("ada");

    await screen.findByRole("table", { name: "Meetings by day and time" });
    screen.getByRole("button", { name: `Ada Lovelace, ${SENT_NAME}` });
    expect(
      screen.queryByRole("button", { name: `Grace Hopper, ${DRAFT_NAME}` })
    ).toBeNull();
  });

  it("swaps an interviewer on a draft straight away", async () => {
    renderSection();

    await pickOption(`Interviewer, ${DRAFT_NAME}`, "Katherine Johnson");

    await waitFor(() => {
      expect(calls.swapHost.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: draft.id,
        fromMemberId: HEDY,
        toMemberId: KATHERINE,
      });
    });
  });

  it("lists the seat's interviewer and hosts free at the meeting's time, with busy and other teams' hosts on request", async () => {
    renderSection();

    const list = await openSelect(`Interviewer, ${DRAFT_NAME}`);

    expect(optionsOf(list)).toEqual([
      "Hedy Lamarr",
      "Katherine Johnson",
      "Show all (2 more)",
    ]);
    press(within(list).getByRole("option", { name: SHOW_ALL }));

    await waitFor(() => {
      expect(optionsOf(list)).toEqual([
        "Hedy Lamarr",
        "Katherine Johnson",
        "second@example.comBusy",
        "Margaret Hamilton",
      ]);
    });
    within(list).getByRole("group", { name: "Software" });
    within(list).getByRole("group", { name: "All" });
    within(list).getByRole("group", { name: "Other teams" });
    expect(calls.swapHost).not.toHaveBeenCalled();
  });

  it("still swaps in a busy interviewer when picked", async () => {
    renderSection();

    await pickBusyOption(
      `Interviewer, ${DRAFT_NAME}`,
      "second@example.comBusy"
    );

    await waitFor(() => {
      expect(calls.swapHost.mock.calls[0]?.[0]).toMatchObject({
        toMemberId: "mbr_01jh0000000000000000000002",
      });
    });
  });

  it("clears an interviewer on a draft straight away", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("button", {
        name: `Clear Interviewer, ${DRAFT_NAME}`,
      })
    );

    await waitFor(() => {
      expect(calls.clearHost.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: draft.id,
        memberId: HEDY,
      });
    });
  });

  it("clears an interviewer by pressing them again", async () => {
    renderSection();

    await pickOption(`Interviewer, ${DRAFT_NAME}`, "Hedy Lamarr");

    await waitFor(() => {
      expect(calls.clearHost.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: draft.id,
        memberId: HEDY,
      });
    });
    expect(calls.swapHost).not.toHaveBeenCalled();
  });

  it("asks before clearing an interviewer on a sent meeting", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("button", {
        name: `Clear Interviewer 1, ${SENT_NAME}`,
      })
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Clear the interviewer?",
    });
    expect(calls.clearHost).not.toHaveBeenCalled();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Clear interviewer" })
    );

    await waitFor(() => {
      expect(calls.clearHost).toHaveBeenCalledOnce();
    });
  });

  it("shows an empty seat as a blank pill, and fills it", async () => {
    const empty = meetingFixture({ hosts: [], needsAttention: true });
    calls.options.mockResolvedValue([
      { ...meetingOptions[0], meetingId: empty.id },
    ]);
    renderSection({ guests: [grace], meetings: [empty] });

    const row = await rowOf("Grace Hopper");
    within(
      within(row).getByRole("combobox", { name: `Interviewer, ${DRAFT_NAME}` })
    ).getByText("No interviewer");
    expect(
      within(row).queryByRole("img", { name: "No interviewer" })
    ).toBeNull();
    expect(
      within(row).queryByRole("img", { name: "Needs attention" })
    ).toBeNull();

    await pickOption(`Interviewer, ${DRAFT_NAME}`, "Katherine Johnson");

    await waitFor(() => {
      expect(calls.swapHost.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: empty.id,
        toMemberId: KATHERINE,
      });
    });
  });

  it("counts a host from another team as filling the seat", async () => {
    const overridden = meetingFixture({
      hosts: [
        {
          email: "mech@example.com",
          memberId: "mbr_01jh0000000000000000000005",
          name: "Margaret Hamilton",
        },
      ],
    });
    renderSection({ guests: [grace], meetings: [overridden] });

    const row = await rowOf("Grace Hopper");
    expect(
      within(row).getAllByRole("combobox", { name: INTERVIEWER })
    ).toHaveLength(1);
    expect(
      within(row).queryByRole("img", { name: "No interviewer" })
    ).toBeNull();
    // Only hosts on the meeting's teams are checked for freeness, so no warning is given.
    await waitFor(() => {
      expect(calls.options).toHaveBeenCalled();
    });
    expect(
      within(row).queryByRole("img", {
        name: "Margaret Hamilton is busy at this time",
      })
    ).toBeNull();
  });

  it("asks before swapping an interviewer on a sent meeting", async () => {
    renderSection();

    await pickOption(`Interviewer 1, ${SENT_NAME}`, "Katherine Johnson");
    const dialog = await screen.findByRole("alertdialog", {
      name: "Change the interviewer?",
    });
    expect(calls.swapHost).not.toHaveBeenCalled();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Change interviewer" })
    );

    await waitFor(() => {
      expect(calls.swapHost).toHaveBeenCalledOnce();
    });
  });

  it("shows hosts their panel's names without a way to change them", async () => {
    renderSection({ event: eventFixture({ role: "host" }), meetings: [draft] });

    within(await rowOf("Grace Hopper")).getByText("Hedy Lamarr");
    expect(
      screen.queryByRole("button", {
        name: `Change Hedy Lamarr, ${DRAFT_NAME}`,
      })
    ).toBeNull();
  });

  it("sorts by a column, then reverses it", async () => {
    renderSection();

    fireEvent.click(await screen.findByRole("button", { name: "Guest" }));
    expect(guestCells()).toEqual([ada, alan, grace, linus].map(cell));
    expect(
      screen
        .getByRole("columnheader", { name: "Guest" })
        .getAttribute("aria-sort")
    ).toBe("ascending");

    fireEvent.click(screen.getByRole("button", { name: "Guest" }));
    expect(guestCells()).toEqual([linus, grace, alan, ada].map(cell));
    expect(
      screen
        .getByRole("columnheader", { name: "Guest" })
        .getAttribute("aria-sort")
    ).toBe("descending");
  });

  it("shows 25 guests a page", async () => {
    const many = Array.from({ length: 30 }, (_, index) => waitingGuest(index));
    renderSection({ guests: many, meetings: [] });

    await rowOf("Guest 00");
    expect(screen.getAllByRole("row")).toHaveLength(26);
    screen.getByText("Showing 1–25 of 30");

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));

    await rowOf("Guest 29");
    expect(screen.queryByText("Guest 00")).toBeNull();
    screen.getByText("Showing 26–30 of 30");
    expect(
      screen.getByRole("button", { name: "Next page" }).hasAttribute("disabled")
    ).toBe(true);
  });

  it("shows the page controls even when every guest fits on one page", async () => {
    renderSection();

    await rowOf("Grace Hopper");
    screen.getByText("Showing 1–4 of 4");
    expect(
      screen.getByRole("button", { name: "Next page" }).hasAttribute("disabled")
    ).toBe(true);
  });

  it("goes back to the first page when the search changes", async () => {
    const many = Array.from({ length: 30 }, (_, index) => waitingGuest(index));
    renderSection({ guests: many, meetings: [] });

    fireEvent.click(await screen.findByRole("button", { name: "Next page" }));
    await rowOf("Guest 29");
    await searchFor("guest");

    await rowOf("Guest 00");
    screen.getByText("Showing 1–25 of 30");
  });

  it("schedules every guest still waiting in one go", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("button", { name: "Schedule 1 waiting guest" })
    );

    await waitFor(() => {
      expect(calls.scheduleAll.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
      });
    });
  });

  it("offers no scheduling when every guest has a meeting", async () => {
    renderSection({ guests: [grace, alan, ada] });

    await rowOf("Grace Hopper");
    expect(screen.queryByRole("button", { name: WAITING })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "No guests waiting" })
    ).toBeNull();
  });

  it("leaves scheduling to organisers", async () => {
    renderSection({ event: eventFixture({ role: "host" }), meetings: [draft] });

    await rowOf("Grace Hopper");
    expect(screen.queryByRole("button", { name: WAITING })).toBeNull();
    expect(screen.queryByRole("combobox", { name: EDITABLE })).toBeNull();
    expect(screen.queryByRole("button", { name: WHEN })).toBeNull();
  });

  it("picks a day, then one of the times the meeting could be held", async () => {
    renderSection();

    const picker = await pickDay(DRAFT_NAME, JAN_10);

    expect(calls.times).toHaveBeenCalledWith({
      eventId: EVENT_ID,
      meetingId: draft.id,
    });
    within(picker).getByRole("button", { name: "Back to days" });
    // The hour's only time is at 00 minutes, so that is picked with it.
    await pickClock("Hour", "10");
    await setTime();

    await waitFor(() => {
      expect(calls.move.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: draft.id,
        startsAt: new Date("2027-01-10T02:00:00Z"),
        roomId: null,
      });
    });
  });

  it("goes straight to the day's times when the time is pressed", async () => {
    renderSection();

    await openWhen(DRAFT_NAME, "time");
    await pickClock("Hour", "14, guest's pick");
    await setTime();

    await waitFor(() => {
      expect(calls.move.mock.calls[0]?.[0]).toMatchObject({
        meetingId: draft.id,
        startsAt: new Date("2027-01-09T06:00:00Z"),
      });
    });
  });

  it("greys out days with no time free", async () => {
    renderSection();

    await pickDay(DRAFT_NAME, JAN_9);
    fireEvent.click(screen.getByRole("button", { name: "Back to days" }));

    expect(await screen.findByRole("button", { name: JAN_11 })).toHaveProperty(
      "disabled",
      true
    );
  });

  it("marks the times the guests chose", async () => {
    renderSection();

    const picker = await pickDay(DRAFT_NAME, JAN_9);
    fireEvent.click(
      within(picker).getByRole("switch", { name: "Manual override" })
    );

    const hours = await openClock("Hour");
    within(hours).getByRole("option", { name: "14, guest's pick" });
    within(hours).getByRole("option", { name: "15" });
  });

  it("picks a busy time with the manual override on", async () => {
    renderSection();

    const picker = await pickDay(DRAFT_NAME, JAN_9);
    fireEvent.click(
      within(picker).getByRole("switch", { name: "Manual override" })
    );
    await pickClock("Hour", "15");
    await setTime();

    await waitFor(() => {
      expect(calls.move.mock.calls[0]?.[0]).toMatchObject({
        startsAt: new Date("2027-01-09T07:00:00Z"),
      });
    });
  });

  it("asks before moving a sent meeting, keeping its room", async () => {
    renderSection();

    await pickDay(SENT_NAME, JAN_10);
    await pickClock("Hour", "11, guest's pick");
    await setTime();
    const dialog = await screen.findByRole("alertdialog", {
      name: "Move this meeting?",
    });
    expect(calls.move).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Move" }));

    await waitFor(() => {
      expect(calls.move.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: sent.id,
        startsAt: new Date("2027-01-10T03:00:00Z"),
        roomId: sent.room?.id,
      });
    });
  });

  it("lists the rooms free at the meeting's time, with busy ones on request", async () => {
    renderSection();

    const list = await openSelect(`Room, ${SENT_NAME}`);

    expect(optionsOf(list)).toEqual([
      "Seminar Room 1",
      "Show all (1 more)",
      "Add new room…",
    ]);
    press(within(list).getByRole("option", { name: SHOW_ALL }));

    await waitFor(() => {
      expect(optionsOf(list)).toEqual([
        "Seminar Room 1",
        "Lecture TheatreBusy",
        "Add new room…",
      ]);
    });
  });

  it("leaves out the override when every room is free", async () => {
    calls.options.mockResolvedValue([
      meetingOptions[0],
      { ...meetingOptions[1], roomIds: [SEMINAR_ROOM, LECTURE_THEATRE] },
    ]);
    renderSection();

    const list = await openSelect(`Room, ${SENT_NAME}`);

    await waitFor(() => {
      expect(optionsOf(list)).toEqual([
        "Seminar Room 1",
        "Lecture Theatre",
        "Add new room…",
      ]);
    });
  });

  it("moves an in-person meeting to another room at the same time", async () => {
    renderSection();

    await pickBusyOption(`Room, ${SENT_NAME}`, "Lecture TheatreBusy");
    fireEvent.click(
      within(
        await screen.findByRole("alertdialog", { name: "Move this meeting?" })
      ).getByRole("button", { name: "Move" })
    );

    await waitFor(() => {
      expect(calls.move.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: sent.id,
        startsAt: sent.startsAt,
        roomId: "room_01jh0000000000000000000002",
      });
    });
  });

  it.each([
    [
      "pressing the current room again",
      async () => {
        await pickOption(`Room, ${SENT_NAME}`, "Seminar Room 1");
      },
    ],
  ])("clears the room with %s", async (_case, clearIt) => {
    renderSection();

    await clearIt();
    fireEvent.click(
      within(
        await screen.findByRole("alertdialog", { name: "Move this meeting?" })
      ).getByRole("button", { name: "Move" })
    );

    await waitFor(() => {
      expect(calls.move.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: sent.id,
        startsAt: sent.startsAt,
        roomId: null,
      });
    });
  });

  it("has no clear button beside the room", async () => {
    renderSection();

    await rowOf("Ada Lovelace");
    expect(
      screen.queryByRole("button", { name: `Clear room, ${SENT_NAME}` })
    ).toBeNull();
  });

  it("has no clear buttons inside the dropdowns", async () => {
    renderSection();

    const list = await openSelect(`Interviewer, ${DRAFT_NAME}`);

    expect(
      within(list).queryByRole("option", { name: "Clear interviewer" })
    ).toBeNull();
  });

  it("offers no room for an online meeting", async () => {
    renderSection();

    within(await rowOf("Grace Hopper")).getByText("Online");
    expect(
      screen.queryByRole("combobox", { name: `Room, ${DRAFT_NAME}` })
    ).toBeNull();
  });

  describe("on a phone", () => {
    // A phone fails the wide query, so the schedule shows as a list.
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        (query: string) =>
          ({
            matches: !query.includes("min-width"),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
          }) as unknown as MediaQueryList
      );
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const itemOf = async (guestName: string): Promise<HTMLElement> =>
      await screen.findByRole("listitem", { name: guestName });

    // One item per guest, named for them; the panel's own list items have no name.
    const guestNames = (): string[] =>
      within(screen.getByRole("list", { name: "Guests" }))
        .getAllByRole("listitem", { name: NAMED })
        .map(
          (item) =>
            item.querySelector(`[id="${item.getAttribute("aria-labelledby")}"]`)
              ?.textContent ?? ""
        );

    const openMenu = async (name: string): Promise<HTMLElement> => {
      fireEvent.click(await screen.findByRole("button", { name }));

      return await screen.findByRole("menu");
    };

    const menuItems = (menu: HTMLElement): (string | null)[] =>
      within(menu)
        .getAllByRole("menuitemradio")
        .map((item) => item.textContent);

    it("lists each guest as an item, with no table or column headings", async () => {
      renderSection();

      const item = await itemOf("Ada Lovelace");
      within(item).getByText(ada.email);
      within(item).getByRole("button", { name: `When, ${SENT_NAME}` });
      within(item).getByRole("combobox", { name: `Room, ${SENT_NAME}` });
      within(item).getByText("Confirmed");
      expect(screen.queryByRole("table")).toBeNull();
      expect(screen.queryByRole("columnheader")).toBeNull();
      const views = screen.getByRole("tablist", { name: "View" });
      within(views).getByRole("tab", { name: "List", selected: true });
      within(views).getByRole("tab", { name: "Calendar", selected: false });
    });

    it("shows a guest with no name by their email, once, with their own menu", async () => {
      renderSection({ guests: [invited], meetings: [] });

      const item = await itemOf("brian@example.com");
      expect(within(item).getAllByText("brian@example.com")).toHaveLength(1);
      fireEvent.click(
        within(item).getByRole("button", {
          name: "Guest actions, brian@example.com",
        })
      );
      fireEvent.click(
        await screen.findByRole("menuitem", { name: "Remove guest" })
      );
      fireEvent.click(
        within(
          await screen.findByRole("alertdialog", { name: "Remove 1 guest?" })
        ).getByRole("button", { name: "Remove guest" })
      );

      await waitFor(() => {
        expect(calls.remove.mock.calls[0]?.[0]).toEqual({
          eventId: EVENT_ID,
          guestId: invited.id,
        });
      });
    });

    it("filters by status from a menu, naming the filter in force", async () => {
      renderSection();

      const menu = await openMenu("Filter");
      expect(menuItems(menu)).toEqual([
        "All (4)",
        "Invited (0)",
        "Waiting for a meeting (1)",
        "Scheduled (2)",
        "Contacted (0)",
        "Confirmed (1)",
        "No slot found (0)",
        "Cancelled (0)",
      ]);
      expect(screen.queryByRole("combobox", { name: "Status" })).toBeNull();
      press(within(menu).getByRole("menuitemradio", { name: "Scheduled (2)" }));

      await waitFor(() => {
        expect(screen.queryByText("Ada Lovelace")).toBeNull();
      });
      screen.getByText("Grace Hopper");
      screen.getByRole("button", { name: "Filter, Scheduled" });
    });

    it("sorts by a field from a menu, then reverses it", async () => {
      renderSection();

      await itemOf("Grace Hopper");
      // The menu stays open, so a field and its order can be picked in one go.
      const menu = await openMenu("Sort");
      expect(menuItems(menu)).toEqual([
        "Default",
        "Guest",
        "When",
        "Status",
        "Ascending",
        "Descending",
      ]);
      press(within(menu).getByRole("menuitemradio", { name: "Guest" }));
      await waitFor(() => {
        expect(guestNames()).toEqual(
          [ada, alan, grace, linus].map(({ name }) => name)
        );
      });

      press(within(menu).getByRole("menuitemradio", { name: "Descending" }));
      await waitFor(() => {
        expect(guestNames()).toEqual(
          [linus, grace, alan, ada].map(({ name }) => name)
        );
      });
    });

    it("keeps the search box open across the top", async () => {
      renderSection();

      const search = await screen.findByRole("searchbox", {
        name: "Search guests",
      });
      expect(
        screen.queryByRole("button", { name: "Search guests" })
      ).toBeNull();
      fireEvent.change(search, { target: { value: "ada" } });

      await waitFor(() => {
        expect(screen.queryByText("Grace Hopper")).toBeNull();
      });
      fireEvent.blur(search);
      screen.getByRole("searchbox", { name: "Search guests" });
    });

    describe("moving a meeting", () => {
      const pressHour = async (name: string) => {
        const hours = await screen.findByRole("group", { name: "Hour" });

        fireEvent.click(within(hours).getByRole("button", { name }));
      };

      it.each([
        { guest: DRAFT_NAME, part: "day" },
        { guest: DRAFT_NAME, part: "time" },
      ] as const)(
        "opens a named dialog on the $part, saying what is moving",
        async ({ guest, part }) => {
          renderSection();

          await openWhen(guest, part);
          const dialog = await screen.findByRole("dialog", {
            name: "Move meeting",
          });

          const description = (dialog.getAttribute("aria-describedby") ?? "")
            .split(" ")
            .map((id) => document.querySelector(`[id="${id}"]`)?.textContent)
            .join(" ");
          expect(description).toContain(guest);
          expect(description).toMatch(TIME_ZONE_NOTE);
          within(dialog).getByRole("button", { name: "Close" });
          if (part === "day") {
            await within(dialog).findByRole("grid");
          } else {
            await within(dialog).findByRole("group", { name: "Hour" });
          }
        }
      );

      it("closes from its close button, moving nothing", async () => {
        renderSection();

        await openWhen(DRAFT_NAME, "time");
        const dialog = await screen.findByRole("dialog", {
          name: "Move meeting",
        });
        fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));

        await waitFor(() => {
          expect(screen.queryByRole("dialog")).toBeNull();
        });
        expect(calls.move).not.toHaveBeenCalled();
      });

      it("moves a draft and closes once the time is set", async () => {
        renderSection();

        await openWhen(DRAFT_NAME, "time");
        await screen.findByRole("dialog", { name: "Move meeting" });
        await pressHour("14, guest's pick");
        await setTime();

        await waitFor(() => {
          expect(calls.move.mock.calls[0]?.[0]).toMatchObject({
            meetingId: draft.id,
            startsAt: new Date("2027-01-09T06:00:00Z"),
          });
        });
        await waitFor(() => {
          expect(screen.queryByRole("dialog")).toBeNull();
        });
      });

      it("asks before moving a sent meeting, once the dialog has closed", async () => {
        renderSection();

        await openWhen(SENT_NAME, "time");
        await screen.findByRole("dialog", { name: "Move meeting" });
        await pressHour("11, guest's pick");
        await setTime();

        const confirmation = await screen.findByRole("alertdialog", {
          name: "Move this meeting?",
        });
        await waitFor(() => {
          expect(screen.queryByRole("dialog")).toBeNull();
        });
        expect(calls.move).not.toHaveBeenCalled();
        fireEvent.click(
          within(confirmation).getByRole("button", { name: "Move" })
        );

        await waitFor(() => {
          expect(calls.move.mock.calls[0]?.[0]).toMatchObject({
            meetingId: sent.id,
            startsAt: new Date("2027-01-10T03:00:00Z"),
          });
        });
      });
    });

    it("leaves out the checkboxes", async () => {
      renderSection();

      await itemOf("Grace Hopper");
      expect(screen.queryByRole("checkbox")).toBeNull();
      screen.getByRole("button", { name: "Filter" });
    });

    it("loads more guests at the end of the list instead of paging", async () => {
      let reachEnd = (): void => undefined;
      vi.stubGlobal(
        "IntersectionObserver",
        class {
          constructor(callback: IntersectionObserverCallback) {
            reachEnd = () => {
              callback(
                [{ isIntersecting: true } as IntersectionObserverEntry],
                this as unknown as IntersectionObserver
              );
            };
          }

          observe = vi.fn();
          disconnect = vi.fn();
        }
      );
      const many = Array.from({ length: 30 }, (_, index) =>
        waitingGuest(index)
      );
      renderSection({ guests: many, meetings: [] });

      await itemOf("Guest 00");
      expect(guestNames()).toHaveLength(25);
      screen.getByText("Showing 25 of 30");
      expect(screen.queryByRole("button", { name: "Next page" })).toBeNull();

      act(() => {
        reachEnd();
      });

      await itemOf("Guest 29");
      expect(guestNames()).toHaveLength(30);
      screen.getByText("Showing 30 of 30");
      expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
    });

    it("shows more guests from a button too", async () => {
      const many = Array.from({ length: 30 }, (_, index) =>
        waitingGuest(index)
      );
      renderSection({ guests: many, meetings: [] });

      fireEvent.click(await screen.findByRole("button", { name: "Show more" }));

      await itemOf("Guest 29");
    });
  });
});
