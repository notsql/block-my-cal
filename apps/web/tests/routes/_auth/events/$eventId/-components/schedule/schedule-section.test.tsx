import { QueryClient } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useState } from "react";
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
import { waitForLoadedCode } from "../../../../../../loaded-code";
import { pressSpace } from "../../../../../../press-space";
import { renderWithRouter } from "../../../../../../render-with-router";

import { eventFixture } from "../event-fixture";
import { guestFixture } from "./guest-fixture";
import { EVENT_ID, meetingFixture, teams } from "./meeting-fixture";

const { calls, toast } = vi.hoisted(() => ({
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
    scheduleGuests: vi.fn(),
    send: vi.fn(),
    setBlocks: vi.fn(),
    swapHost: vi.fn(),
  },
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

vi.mock("sonner", () => ({ toast }));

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
      meeting: {
        cancel: mutation(calls.cancel),
        release: mutation(calls.release),
        scheduleAll: mutation(calls.scheduleAll),
        scheduleGuests: mutation(calls.scheduleGuests),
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
      form: {
        get: {
          queryOptions: ({ input }: { input: unknown }) => ({
            queryKey: ["form", "get", input],
            queryFn: () => Promise.resolve([]),
          }),
        },
      },
      guest: {
        answers: {
          queryOptions: ({ input }: { input: unknown }) => ({
            queryKey: ["guest", "answers", input],
            queryFn: () => Promise.resolve([]),
          }),
        },
        invite: mutation(calls.invite),
        remove: mutation(calls.remove),
        list: { key: () => ["guest", "list"] },
      },
    },
  };
});

const OPEN_BOOKINGS = "Open bookings from Share to start taking responses.";
const REOPEN_BOOKINGS =
  "Bookings are closed. Reopen them from Share to take responses.";
const INVITE_A_GUEST = "Invite a guest and they show up here.";
const AWAIT_INVITES = "Guests show up here once they are invited.";
const NO_GUEST_COUNTS = [
  "All (0)",
  "Invited (0)",
  "Unscheduled (0)",
  "Scheduled (0)",
  "Contacted (0)",
  "Confirmed (0)",
  "No slot found (0)",
  "Cancelled (0)",
];
const TIME_ZONE_NOTE = "Times in Asia/Singapore";
const DIALOG_TIME_ZONE_NOTE = "Times are in Asia/Singapore.";
// Either wording, so a leftover note counts as a second one.
const ANY_TIME_ZONE_NOTE = /Times (?:are )?in /u;
const COUNT_THEN_MIDDOT = /Showing 1–4 of 4\s*·/u;
const INVALID_DATE = /invalid|NaN|undefined/iu;
const CREATED = /Created/u;
const HOSTS_TOLD = /hosts/u;
const CANCELLED_EMAIL = /email them that it is cancelled/u;
const ANY_ACTIONS = /(?:Guest|Meeting) actions/u;
const DRAFT_NAME = "Sat 09/01 10:00–10:30";
const SENT_NAME = "Sun 10/01 09:00–09:30";
// Any accessible name at all: a guest's list item has one, a panel seat's has none.
const NAMED = /./u;
const EDITABLE = /^(?:Interviewer|Room)/u;
const WHEN = /^When, /u;
const JAN_9 = /January 9th/u;
const JAN_10 = /January 10th/u;
const JAN_11 = /January 11th/u;
const SHOW_ALL = /^Show all/u;
const REMOVE = /^Remove/u;
const SEND = /^Send/u;
const SCHEDULE = /^Schedule/u;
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

// Newest first: Ada, Linus, Grace, Alan. No other order of theirs is the same.
const grace = guestFixture({ meetingId: draft.id, status: "drafted" });
const alan = guestFixture({
  createdAt: new Date("2027-01-01T02:00:00Z"),
  email: "alan@example.com",
  id: "gst_01jh0000000000000000000002",
  meetingId: flagged.id,
  name: "Alan Turing",
  status: "drafted",
});
const ada = guestFixture({
  createdAt: new Date("2027-01-05T02:00:00Z"),
  email: "ada@example.com",
  id: "gst_01jh0000000000000000000003",
  meetingId: sent.id,
  name: "Ada Lovelace",
  status: "accepted",
});
const linus = guestFixture({
  createdAt: new Date("2027-01-04T02:00:00Z"),
  email: "linus@example.com",
  id: "gst_01jh0000000000000000000004",
  name: "Linus Torvalds",
});

// Booked into Ada's meeting after it was sent, so still without an invite.
const joan = guestFixture({
  email: "joan@example.com",
  id: "gst_01jh0000000000000000000007",
  meetingId: sent.id,
  name: "Joan Clarke",
  status: "drafted",
});

const mary = guestFixture({
  email: "mary@example.com",
  id: "gst_01jh0000000000000000000008",
  meetingId: sent.id,
  name: "Mary Jackson",
  status: "drafted",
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

const barbara = guestFixture({
  email: "barbara@example.com",
  id: "gst_01jh0000000000000000000006",
  name: "Barbara Liskov",
  status: "unassigned",
});

const invited = guestFixture({
  email: "brian@example.com",
  id: "gst_01jh0000000000000000000005",
  name: "",
  times: [],
  status: "invited",
  submittedAt: null,
  teamIds: [],
});

// Guest 00 is the newest, so they are listed in order of their numbers.
const waitingGuest = (index: number): Guest =>
  guestFixture({
    createdAt: new Date(Date.UTC(2027, 0, 3, 2, -index)),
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
  teams: shownTeams = teams,
  view = "table",
}: {
  event?: ReturnType<typeof eventFixture>;
  guests?: Guest[];
  meetings?: Meeting[];
  onViewChange?: (view: ScheduleView) => void;
  queryClient?: QueryClient;
  teams?: typeof teams;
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
      teams={shownTeams}
      view={view}
    />,
    "/",
    queryClient
  );

// A guest and their meeting in an event with no teams, which have none to name.
const NO_TEAMS = {
  guests: [{ ...grace, teamIds: [] }],
  meetings: [meetingFixture({ teamIds: [] })],
  teams: [],
};

// 01:30 on 5 January in Singapore, but still the 4th in UTC and for the viewer.
const LATE_ON_4TH = new Date("2027-01-04T17:30:00Z");
const ROLES = ["organiser", "host"] as const;

// As an API from before guests had their created date sends them.
const withoutCreatedAt = (guest: Guest): Guest => {
  const { createdAt: _createdAt, ...old } = guest;

  return old as Guest;
};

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

const ariaSort = (name: string): string | null =>
  screen.getByRole("columnheader", { name }).getAttribute("aria-sort");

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

// The section as its page holds it, so pressing a view tab really changes the view.
const SwitchingSection = () => {
  const [view, setView] = useState<ScheduleView>("table");

  return (
    <ScheduleSection
      event={eventFixture({ format: "hybrid" })}
      guests={[grace, alan, ada, linus]}
      meetings={[draft, flagged, sent]}
      members={members}
      onViewChange={setView}
      rooms={rooms}
      teams={teams}
      view={view}
    />
  );
};

const findToolbar = async (): Promise<HTMLElement> =>
  await screen.findByRole("toolbar", { name: "Schedule actions" });

const tick = async (guest: Guest) => {
  fireEvent.click(
    await screen.findByRole("checkbox", { name: `Select ${guest.name}` })
  );
};

// Schedules one guest from the menu on their row.
const scheduleFromMenu = async (guest: Guest) => {
  fireEvent.click(
    await screen.findByRole("button", { name: `Guest actions, ${guest.name}` })
  );
  fireEvent.click(
    await screen.findByRole("menuitem", { name: "Schedule guest" })
  );
};

const expectInOrder = (elements: HTMLElement[]) => {
  const inPage = elements.toSorted((a, b) =>
    a.compareDocumentPosition(b) === Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
  );

  expect(elements).toEqual(inPage);
};

// The one time zone note on the screen, wherever it sits.
const onlyZoneNote = (): HTMLElement => {
  const note = screen.getByText(TIME_ZONE_NOTE);
  expect(screen.getAllByText(ANY_TIME_ZONE_NOTE)).toEqual([note]);

  return note;
};

describe("ScheduleSection", () => {
  beforeEach(() => {
    viewer.timeZone = "America/New_York";
    for (const fn of Object.values(calls)) {
      fn.mockReset().mockResolvedValue({});
    }
    for (const fn of Object.values(toast)) {
      fn.mockReset();
    }
    calls.reassign.mockResolvedValue({ warnings: [] });
    calls.move.mockResolvedValue({ warnings: [] });
    calls.options.mockResolvedValue(meetingOptions);
    calls.times.mockImplementation(
      async ({ meetingId }: { meetingId: string }) =>
        await Promise.resolve(availableTimes[meetingId] ?? [])
    );
    calls.scheduleGuests.mockResolvedValue({ scheduled: 1, unplaced: 0 });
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

  it("opens with the newest guest first, with or without a meeting", async () => {
    renderSection();

    await rowOf("Grace Hopper");

    expect(guestCells()).toEqual([ada, linus, grace, alan].map(cell));
    expect(ariaSort("Created")).toBe("descending");
  });

  it("flips the created order, and starts it at newest first from another column", async () => {
    renderSection();
    const pressCreated = () => {
      fireEvent.click(screen.getByRole("button", { name: "Created" }));
    };
    await rowOf("Grace Hopper");

    pressCreated();
    expect(guestCells()).toEqual([alan, grace, linus, ada].map(cell));
    expect(ariaSort("Created")).toBe("ascending");

    pressCreated();
    expect(guestCells()).toEqual([ada, linus, grace, alan].map(cell));
    expect(ariaSort("Created")).toBe("descending");

    fireEvent.click(screen.getByRole("button", { name: "Guest" }));
    expect(ariaSort("Created")).toBe("none");
    pressCreated();
    expect(guestCells()).toEqual([ada, linus, grace, alan].map(cell));
    expect(ariaSort("Created")).toBe("descending");
  });

  it.each(ROLES)(
    "shows the %s the day each guest was created, in the event's time zone",
    async (role) => {
      renderSection({
        event: eventFixture({ role }),
        guests: [{ ...ada, createdAt: LATE_ON_4TH }],
      });

      within(await rowOf("Ada Lovelace")).getByText("05/01/2027");
      const headings = columnHeadings();
      expect(headings.slice(headings.indexOf("Guest")).slice(0, 3)).toEqual([
        "Guest",
        "Created",
        "When",
      ]);
    }
  );

  it("still lists every guest, in the order they came, when none has a created date", async () => {
    renderSection({
      guests: [grace, alan, ada, linus].map(withoutCreatedAt),
    });

    await rowOf("Grace Hopper");
    expect(ariaSort("Created")).toBe("descending");
    expect(guestCells()).toEqual([grace, alan, ada, linus].map(cell));
    expect(screen.queryByText(INVALID_DATE)).toBeNull();
  });

  it("sorts by When with meetings in time order, then guests still waiting", async () => {
    renderSection();

    await rowOf("Grace Hopper");
    fireEvent.click(screen.getByRole("button", { name: "When" }));

    expect(guestCells()).toEqual([grace, alan, ada, linus].map(cell));
    within(await rowOf("Linus Torvalds")).getByText("Unscheduled");
  });

  it("marks a guest booked with All", async () => {
    const all = meetingFixture({ teamIds: [] });
    renderSection({
      guests: [{ ...grace, teamIds: [] }],
      meetings: [all],
    });

    within(await rowOf("Grace Hopper")).getByRole("img", { name: "All" });
  });

  it("marks no teams when the event has none", async () => {
    renderSection(NO_TEAMS);

    expect(
      within(await rowOf("Grace Hopper")).queryByRole("img", { name: "All" })
    ).toBeNull();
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
    await waitForLoadedCode();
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
      "Unscheduled (1)",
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

  it.each(["table", "calendar"] as const)(
    "offers to clear the search and status when no guests match in the %s view",
    async (view) => {
      renderSection({ view });

      fireEvent.click(await screen.findByRole("combobox", { name: "Status" }));
      press(await screen.findByRole("option", { name: "Scheduled (2)" }));
      await searchFor("nobody");
      await screen.findByText("No guests match");
      screen.getByText("Try another name, email or status.");
      expect(screen.queryByText(ANY_TIME_ZONE_NOTE)).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));

      await waitFor(() => {
        expect(screen.queryByText("No guests match")).toBeNull();
      });
      within(screen.getByRole("combobox", { name: "Status" })).getByText(
        "All (4)"
      );
      expect(screen.queryByDisplayValue("nobody")).toBeNull();
      // Ada is not Scheduled, so she is back only once the status is cleared too.
      screen.getByText("Ada Lovelace");
      screen.getByText("Grace Hopper");
    }
  );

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

  it.each([
    { guest: linus, texts: ["Remove", "Schedule 1 guest"] },
    { guest: grace, texts: ["Remove", "Send 1 meeting"] },
  ])(
    "keeps the full action text on the wide toolbar for $guest.name",
    async ({ guest, texts }) => {
      renderSection();

      await tick(guest);

      const toolbar = within(await findToolbar());
      for (const text of texts) {
        toolbar.getByText(text);
      }
    }
  );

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

  describe("the toolbar", () => {
    it("holds search, status, the view, then only Invite guest, each once", async () => {
      renderSection();

      const toolbar = within(await findToolbar());
      const invite = toolbar.getByRole("button", { name: "Invite guest" });
      const search = toolbar.getByRole("button", { name: "Search guests" });
      expectInOrder([
        search,
        toolbar.getByRole("combobox", { name: "Status" }),
        toolbar.getByRole("tablist", { name: "View" }),
        invite,
      ]);
      expect(toolbar.getAllByRole("button")).toEqual([search, invite]);
      expect(
        screen.getAllByRole("button", { name: "Invite guest" })
      ).toHaveLength(1);
      expect(screen.getAllByRole("tablist", { name: "View" })).toHaveLength(1);
      expect(screen.queryByRole("button", { name: SCHEDULE })).toBeNull();
    });

    it("swaps only the actions while guests are ticked, until the selection is cleared", async () => {
      renderSection();

      await tick(grace);

      const toolbar = within(await findToolbar());
      const view = toolbar.getByRole("tablist", { name: "View" });
      expectInOrder([
        toolbar.getByRole("button", { name: "Search guests" }),
        toolbar.getByRole("combobox", { name: "Status" }),
        view,
      ]);
      for (const name of [
        "Clear selection",
        "Remove 1 guest",
        "Send 1 meeting",
      ]) {
        expectInOrder([view, toolbar.getByRole("button", { name })]);
      }
      expect(screen.queryByRole("button", { name: "Invite guest" })).toBeNull();
      expect(screen.queryByRole("button", { name: SCHEDULE })).toBeNull();

      fireEvent.click(toolbar.getByRole("button", { name: "Clear selection" }));

      toolbar.getByRole("button", { name: "Invite guest" });
      expect(screen.queryByRole("button", { name: SCHEDULE })).toBeNull();
      expect(screen.queryByText("1 selected")).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Clear selection" })
      ).toBeNull();
      expect(screen.queryByRole("button", { name: REMOVE })).toBeNull();
      expect(screen.queryByRole("button", { name: SEND })).toBeNull();
    });

    it("announces how many guests are ticked", async () => {
      renderSection();

      await tick(grace);
      expect(within(await findToolbar()).getByRole("status").textContent).toBe(
        "1 selected"
      );

      await tick(alan);
      expect(within(await findToolbar()).getByRole("status").textContent).toBe(
        "2 selected"
      );
    });

    it("keeps the search and status in force when a guest is ticked and cleared", async () => {
      renderSection();
      await pickOption("Status", "Scheduled (2)");
      await searchFor("grace");

      const toolbar = within(await findToolbar());
      const expectKept = () => {
        expect(
          toolbar.getByRole("searchbox", { name: "Search guests" })
        ).toHaveProperty("value", "grace");
        expect(
          toolbar.getByRole("combobox", { name: "Status" }).textContent
        ).toContain("Scheduled (2)");
        expect(guestCells()).toEqual([cell(grace)]);
      };

      await tick(grace);
      toolbar.getByText("1 selected");
      expectKept();

      fireEvent.click(toolbar.getByRole("button", { name: "Clear selection" }));
      expectKept();
    });

    it("keeps guests ticked, and acts on them, once a search hides them", async () => {
      renderSection();
      await tick(grace);
      await tick(ada);

      await searchFor("ada");

      expect(guestCells()).toEqual([cell(ada)]);
      const toolbar = within(await findToolbar());
      toolbar.getByText("2 selected");
      fireEvent.click(toolbar.getByRole("button", { name: "Remove 2 guests" }));
      fireEvent.click(
        within(
          await screen.findByRole("alertdialog", { name: "Remove 2 guests?" })
        ).getByRole("button", { name: "Remove guests" })
      );

      await waitFor(() => {
        expect(
          calls.remove.mock.calls.map(([input]) => input.guestId).toSorted()
        ).toEqual([grace.id, ada.id].toSorted());
      });
    });

    it("keeps guests ticked, and sends to them, once a status hides them", async () => {
      renderSection();
      await tick(grace);

      await pickOption("Status", "Confirmed (1)");

      await waitFor(() => {
        expect(guestCells()).toEqual([cell(ada)]);
      });
      const toolbar = within(await findToolbar());
      toolbar.getByText("1 selected");
      fireEvent.click(toolbar.getByRole("button", { name: "Send 1 meeting" }));
      fireEvent.click(
        within(await screen.findByRole("alertdialog")).getByRole("button", {
          name: "Send",
        })
      );

      await waitFor(() => {
        expect(calls.send.mock.calls[0]?.[0]).toEqual({
          eventId: EVENT_ID,
          meetingIds: [draft.id],
        });
      });
    });

    it("puts the ticks aside on the calendar and brings them back on the table", async () => {
      renderWithRouter(<SwitchingSection />);
      await tick(grace);

      const toolbar = within(await findToolbar());
      fireEvent.click(screen.getByRole("tab", { name: "Calendar" }));

      await toolbar.findByRole("button", { name: "Invite guest" });
      expect(screen.queryByRole("button", { name: SCHEDULE })).toBeNull();
      expect(screen.queryByText("1 selected")).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Clear selection" })
      ).toBeNull();
      expect(screen.queryByRole("button", { name: REMOVE })).toBeNull();
      expect(screen.queryByRole("button", { name: SEND })).toBeNull();

      fireEvent.click(screen.getByRole("tab", { name: "Table" }));

      await toolbar.findByText("1 selected");
      toolbar.getByRole("button", { name: "Remove 1 guest" });
      expect(
        screen
          .getByRole("checkbox", { name: "Select Grace Hopper" })
          .getAttribute("aria-checked")
      ).toBe("true");
      expect(screen.queryByRole("button", { name: "Invite guest" })).toBeNull();
    });

    it.each([
      ["organiser", ["Search guests", "Invite guest"]],
      ["host", ["Search guests"]],
    ] as const)(
      "keeps every control for the %s when there are no guests",
      async (role, buttons) => {
        renderSection({
          event: eventFixture({ role }),
          guests: [],
          meetings: [],
        });

        const toolbar = within(await findToolbar());
        expect(toolbar.getAllByRole("button")).toEqual(
          buttons.map((name) => toolbar.getByRole("button", { name }))
        );
        toolbar.getByRole("tablist", { name: "View" });
        fireEvent.click(toolbar.getByRole("combobox", { name: "Status" }));
        expect(optionsOf(await screen.findByRole("listbox"))).toEqual(
          NO_GUEST_COUNTS
        );
      }
    );

    it("stays complete above the message when nothing matches", async () => {
      renderSection();

      await searchFor("nobody");

      const row = await findToolbar();
      const toolbar = within(row);
      toolbar.getByRole("searchbox", { name: "Search guests" });
      toolbar.getByRole("combobox", { name: "Status" });
      toolbar.getByRole("button", { name: "Invite guest" });
      expect(screen.queryByRole("button", { name: SCHEDULE })).toBeNull();
      toolbar.getByRole("tablist", { name: "View" });
      expectInOrder([row, screen.getByText("No guests match")]);
    });

    it("gives hosts search, status and the view, but no actions or ticks", async () => {
      renderSection({
        event: eventFixture({ role: "host" }),
        meetings: [draft],
      });

      const toolbar = within(await findToolbar());
      const search = toolbar.getByRole("button", { name: "Search guests" });
      expect(toolbar.getAllByRole("button")).toEqual([search]);
      expectInOrder([
        search,
        toolbar.getByRole("combobox", { name: "Status" }),
        toolbar.getByRole("tablist", { name: "View" }),
      ]);
      expect(screen.queryByRole("button", { name: "Invite guest" })).toBeNull();
      expect(screen.queryByRole("button", { name: SCHEDULE })).toBeNull();
      expect(screen.queryByRole("checkbox")).toBeNull();
    });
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

  it.each([
    {
      case: "one who joined a sent meeting",
      chosen: [joan],
      action: "Send 1 meeting",
      meetingIds: [sent.id],
    },
    {
      case: "several on one sent meeting and one on a draft",
      chosen: [joan, mary, grace],
      action: "Send 2 meetings",
      meetingIds: [draft.id, sent.id],
    },
  ])(
    "sends the meetings of guests still without an invite: $case",
    async ({ action, chosen, meetingIds }) => {
      renderSection({ guests: [grace, ada, joan, mary] });

      for (const guest of chosen) {
        // biome-ignore lint/performance/noAwaitInLoops: one tick after another.
        await tick(guest);
      }
      fireEvent.click(screen.getByRole("button", { name: action }));
      const dialog = await screen.findByRole("alertdialog", {
        name: `${action}?`,
      });
      within(dialog).getByRole("button", { name: "Not now" });
      fireEvent.click(within(dialog).getByRole("button", { name: "Send" }));

      await waitFor(() => {
        expect(calls.send).toHaveBeenCalledOnce();
      });
      const [input] = calls.send.mock.calls[0] ?? [];
      expect({
        ...input,
        meetingIds: input.meetingIds.toSorted(),
      }).toEqual({ eventId: EVENT_ID, meetingIds });
    }
  );

  it.each([
    { case: "has accepted the same meeting", other: ada },
    {
      case: "was already sent the same meeting",
      other: { ...ada, status: "sent" as const },
    },
    {
      case: "joined a sent meeting that needs attention",
      other: { ...alan, meetingId: "mtg_01jh0000000000000000000004" },
    },
  ])("stops offering to send once a ticked guest $case", async ({ other }) => {
    const sentFlagged = meetingFixture({
      ...flagged,
      id: "mtg_01jh0000000000000000000004",
      status: "sent",
    });
    renderSection({
      guests: [joan, other],
      meetings: [sent, sentFlagged],
    });

    await tick(joan);
    screen.getByRole("button", { name: "Send 1 meeting" });
    await tick(other);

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

  describe.each([
    ["invited", "Linus Torvalds", ["Remove guest"]],
    ["submitted", "Linus Torvalds", ["Schedule guest", "Remove guest"]],
    ["unassigned", "Linus Torvalds", ["Schedule guest", "Remove guest"]],
    ["cancelled", "Linus Torvalds", ["Remove guest"]],
    ["invited", "", ["Remove guest"]],
  ] as const)(
    "a guest with no meeting (%s, named %j)",
    (status, name, items) => {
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
        ).toEqual(items);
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
    }
  );

  it("gives guests with a meeting only the meeting's menu", async () => {
    renderSection({ guests: [grace, linus], meetings: [draft] });

    await rowOf("Grace Hopper");
    expect(
      screen
        .getAllByRole("button", { name: ANY_ACTIONS })
        .map((button) => button.getAttribute("aria-label"))
    ).toEqual([
      "Guest actions, Linus Torvalds",
      `Meeting actions, ${DRAFT_NAME}`,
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

    await screen.findByRole("heading", { name: "Responses" });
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
    await waitForLoadedCode();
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

  describe("when there are no guests", () => {
    const writeText = vi.fn();

    beforeEach(() => {
      writeText.mockReset().mockResolvedValue(undefined);
      Object.assign(navigator, { clipboard: { writeText } });
    });

    it.each([
      ["organiser", "open", "draft", OPEN_BOOKINGS],
      ["host", "open", "draft", OPEN_BOOKINGS],
      ["organiser", "open", "closed", REOPEN_BOOKINGS],
      ["host", "open", "closed", REOPEN_BOOKINGS],
      ["organiser", "invite_only", "draft", INVITE_A_GUEST],
      ["organiser", "invite_only", "open", INVITE_A_GUEST],
      ["organiser", "invite_only", "closed", INVITE_A_GUEST],
      ["host", "invite_only", "open", AWAIT_INVITES],
    ] as const)(
      "tells the %s of an event with %s access and %s status how guests arrive, with no link to copy",
      async (role, access, status, hint) => {
        renderSection({
          event: eventFixture({ access, role, status }),
          guests: [],
          meetings: [],
        });

        await screen.findByText("No responses yet");
        screen.getByText(hint);
        expect(
          screen.queryByRole("button", { name: "Copy booking link" })
        ).toBeNull();
        expect(screen.queryByRole("table")).toBeNull();
        expect(
          screen.queryByRole("combobox", { name: "Rows per page" })
        ).toBeNull();
        expect(screen.queryByText(ANY_TIME_ZONE_NOTE)).toBeNull();
      }
    );

    it.each(["organiser", "host"] as const)(
      "gives the %s the booking link to copy while bookings are open",
      async (role) => {
        renderSection({
          event: eventFixture({ access: "open", role, status: "open" }),
          guests: [],
          meetings: [],
        });

        await screen.findByText("No responses yet");
        screen.getByText(
          "Share your booking link. Guests show up here once they book."
        );
        fireEvent.click(
          screen.getByRole("button", { name: "Copy booking link" })
        );

        await waitFor(() => {
          expect(toast.success).toHaveBeenCalledExactlyOnceWith("Link copied");
        });
        expect(writeText).toHaveBeenCalledExactlyOnceWith(
          `${window.location.origin}/book/robotics-2027`
        );
      }
    );

    it("shows the event's empty calendar in the calendar view", async () => {
      renderSection({ guests: [], meetings: [], view: "calendar" });

      const calendar = await screen.findByRole("table", {
        name: "Meetings by day and time",
      });
      expect(within(calendar).queryByRole("button")).toBeNull();
      expectInOrder([calendar, onlyZoneNote()]);
      expect(screen.queryByText("No responses yet")).toBeNull();
    });
  });

  it("notes the time zone once, below the table with the page controls", async () => {
    const many = Array.from({ length: 30 }, (_, index) => waitingGuest(index));
    renderSection({ guests: many, meetings: [] });

    const table = await screen.findByRole("table");
    expectInOrder([table, onlyZoneNote()]);
    expectInOrder([table, screen.getByText("Showing 1–25 of 30")]);
    screen.getByText("Page 1 of 2");
  });

  it("names the event's own time zone", async () => {
    renderSection({ event: eventFixture({ timeZone: "Europe/London" }) });

    await screen.findByText("Times in Europe/London");
  });

  describe("for somebody in the event's own time zone", () => {
    beforeEach(() => {
      viewer.timeZone = "Asia/Singapore";
    });

    it("counts the guests without naming the zone", async () => {
      renderSection();

      const table = await screen.findByRole("table");
      expectInOrder([table, screen.getByText("Showing 1–4 of 4")]);
      expect(document.body.textContent).not.toMatch(COUNT_THEN_MIDDOT);
      expect(document.body.textContent).not.toContain("Singapore");
    });

    it("puts no note under the calendar", async () => {
      renderSection({ view: "calendar" });

      await screen.findByRole("table", { name: "Meetings by day and time" });
      expect(document.body.textContent).not.toContain("Singapore");
      expect(
        [...document.querySelectorAll("p")].filter(
          ({ textContent }) => textContent.trim() === ""
        )
      ).toEqual([]);
    });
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
    // The calendar opens on today, so keep today in these meetings' week.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-09T04:00:00Z"));

    try {
      renderSection({ view: "calendar" });

      await searchFor("ada");

      await screen.findByRole("table", { name: "Meetings by day and time" });
      screen.getByRole("button", { name: `Ada Lovelace, ${SENT_NAME}` });
      expect(
        screen.queryByRole("button", { name: `Grace Hopper, ${DRAFT_NAME}` })
      ).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps meetings at the same time in the API's order on the calendar, whoever is newest", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-09T04:00:00Z"));
    const alongside = {
      ...flagged,
      endsAt: draft.endsAt,
      startsAt: draft.startsAt,
    };

    try {
      renderSection({
        guests: [
          grace,
          { ...alan, createdAt: new Date("2027-01-06T02:00:00Z") },
        ],
        meetings: [draft, alongside],
        view: "calendar",
      });

      await screen.findByRole("table", { name: "Meetings by day and time" });
      expectInOrder([
        screen.getByRole("button", { name: `Grace Hopper, ${DRAFT_NAME}` }),
        screen.getByRole("button", { name: `Alan Turing, ${DRAFT_NAME}` }),
      ]);
    } finally {
      vi.useRealTimers();
    }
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
    expect(ariaSort("Guest")).toBe("ascending");

    fireEvent.click(screen.getByRole("button", { name: "Guest" }));
    expect(guestCells()).toEqual([linus, grace, alan, ada].map(cell));
    expect(ariaSort("Guest")).toBe("descending");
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

  describe("the page controls", () => {
    const PAGE_BUTTONS = [
      "First page",
      "Previous page",
      "Next page",
      "Last page",
    ];

    const renderMany = (count = 30) =>
      renderSection({
        guests: Array.from({ length: count }, (_, index) =>
          waitingGuest(index)
        ),
        meetings: [],
      });

    const pressButton = async (name: string) => {
      fireEvent.click(await screen.findByRole("button", { name }));
    };

    // The rest of the page is hidden from roles until the list has closed.
    const chooseSize = async (size: string) => {
      await pickOption("Rows per page", size);
      await waitFor(() => {
        expect(screen.queryByRole("listbox")).toBeNull();
      });
    };

    const expectSize = (size: string) => {
      within(screen.getByRole("combobox", { name: "Rows per page" })).getByText(
        size
      );
    };

    const expectDisabled = (names: string[]) => {
      const disabled = PAGE_BUTTONS.filter((name) =>
        screen.getByRole("button", { name }).hasAttribute("disabled")
      );

      expect(disabled).toEqual(names);
    };

    const isTicked = (name: string): string | null =>
      screen.getByRole("checkbox", { name }).getAttribute("aria-checked");

    it("offers 10, 25, 50 or 100 rows per page below the table, starting at 25", async () => {
      renderMany();

      const table = await screen.findByRole("table");
      expectInOrder([
        table,
        screen.getByRole("combobox", { name: "Rows per page" }),
      ]);
      expectSize("25");
      expect(guestCells()).toHaveLength(25);

      expect(optionsOf(await openSelect("Rows per page"))).toEqual([
        "10",
        "25",
        "50",
        "100",
      ]);
    });

    it.each([
      { pages: 6, showing: "Showing 1–10 of 60", size: "10", rows: 10 },
      { pages: 2, showing: "Showing 1–50 of 60", size: "50", rows: 50 },
      { pages: 1, showing: "Showing 1–60 of 60", size: "100", rows: 60 },
    ])(
      "shows $size guests a page once chosen",
      async ({ pages, rows, showing, size }) => {
        renderMany(60);

        await chooseSize(size);

        await screen.findByText(showing);
        screen.getByText(`Page 1 of ${pages}`);
        expect(guestCells()).toHaveLength(rows);
        expectSize(size);
      }
    );

    it("goes back to the first page when the size changes", async () => {
      renderMany();
      await pressButton("Next page");
      await screen.findByText("Page 2 of 2");

      await chooseSize("10");

      await screen.findByText("Page 1 of 3");
      screen.getByText("Showing 1–10 of 30");
      screen.getByText("Guest 00");
      expect(screen.queryByText("Guest 10")).toBeNull();
    });

    it("jumps to the last page and back to the first", async () => {
      renderMany();
      await chooseSize("10");

      await pressButton("Last page");
      await screen.findByText("Page 3 of 3");
      screen.getByText("Showing 21–30 of 30");
      screen.getByText("Guest 29");
      expect(screen.queryByText("Guest 00")).toBeNull();

      await pressButton("First page");
      await screen.findByText("Page 1 of 3");
      screen.getByText("Showing 1–10 of 30");
      screen.getByText("Guest 00");
    });

    it("disables only the buttons that lead nowhere", async () => {
      renderMany();
      await chooseSize("10");

      await screen.findByText("Page 1 of 3");
      expectDisabled(["First page", "Previous page"]);

      await pressButton("Next page");
      await screen.findByText("Page 2 of 3");
      expectDisabled([]);

      await pressButton("Next page");
      await screen.findByText("Page 3 of 3");
      expectDisabled(["Next page", "Last page"]);
    });

    it("disables every button but keeps the size when there is one page", async () => {
      renderSection();

      await screen.findByText("Page 1 of 1");
      expectDisabled(PAGE_BUTTONS);
      expectSize("25");
    });

    it("ticks only the rows showing, and keeps them ticked across pages and sizes", async () => {
      renderMany();
      await chooseSize("10");
      await screen.findByText("Page 1 of 3");

      await pressButton("Next page");
      await screen.findByText("Page 2 of 3");
      fireEvent.click(
        screen.getByRole("checkbox", { name: "Select all on this page" })
      );
      await screen.findByText("10 selected");

      await pressButton("Last page");
      await screen.findByText("Page 3 of 3");
      screen.getByText("10 selected");
      expect(isTicked("Select Guest 20")).toBe("false");
      expect(isTicked("Select all on this page")).toBe("false");

      await chooseSize("50");
      await screen.findByText("Page 1 of 1");
      screen.getByText("10 selected");
      expect(isTicked("Select Guest 09")).toBe("false");
      expect(isTicked("Select Guest 10")).toBe("true");
      expect(isTicked("Select Guest 19")).toBe("true");
      expect(isTicked("Select Guest 20")).toBe("false");
    });

    it.each([
      {
        change: async () => {
          await pressButton("Guest");
        },
        name: "sorting",
      },
      {
        change: async () => {
          await pickOption("Status", "Unscheduled (30)");
        },
        name: "filtering",
      },
      {
        change: async () => {
          await searchFor("guest");
        },
        name: "searching",
      },
    ])("keeps the chosen size when $name", async ({ change }) => {
      renderMany();
      await chooseSize("10");
      await pressButton("Next page");
      await screen.findByText("Page 2 of 3");

      await change();

      await screen.findByText("Page 1 of 3");
      screen.getByText("Showing 1–10 of 30");
      expect(guestCells()).toHaveLength(10);
      await waitFor(() => {
        expectSize("10");
      });
    });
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

  describe("scheduling the ticked guests", () => {
    const guests = [grace, alan, ada, linus, barbara, invited];

    const scheduleTicked = async (name: string) => {
      fireEvent.click(await screen.findByRole("button", { name }));
      await waitFor(() => {
        expect(calls.scheduleGuests).toHaveBeenCalledOnce();
      });
    };

    it("offers it beside the other actions when every ticked guest is waiting", async () => {
      renderSection({ guests });

      await tick(linus);

      const toolbar = within(await findToolbar());
      const view = toolbar.getByRole("tablist", { name: "View" });
      toolbar.getByText("1 selected");
      for (const name of [
        "Clear selection",
        "Remove 1 guest",
        "Schedule 1 guest",
      ]) {
        expectInOrder([view, toolbar.getByRole("button", { name })]);
      }
      expect(screen.queryByRole("button", { name: SEND })).toBeNull();

      await tick(barbara);

      toolbar.getByRole("button", { name: "Schedule 2 guests" });
    });

    it.each([
      ["has a draft", grace],
      ["has accepted", ada],
      ["has not chosen times", { ...invited, name: "Brian Kernighan" }],
      ["has cancelled", { ...invited, name: "Brian K", status: "cancelled" }],
    ] as const)(
      "stops offering it once a ticked guest %s",
      async (_case, other) => {
        renderSection({
          guests: [
            linus,
            ...guests.filter(({ id }) => id !== linus.id && id !== other.id),
            other,
          ],
        });

        await tick(linus);
        screen.getByRole("button", { name: "Schedule 1 guest" });
        await tick(other);

        screen.getByRole("button", { name: "Remove 2 guests" });
        expect(screen.queryByRole("button", { name: SCHEDULE })).toBeNull();
        expect(screen.queryByRole("button", { name: SEND })).toBeNull();
      }
    );

    it("schedules only the ticked guests, then refreshes and clears the selection", async () => {
      const { queryClient } = cachedList(["guest", "list"], guests);
      renderSection({ guests, queryClient });
      await tick(linus);
      await waitFor(() => {
        expect(calls.options).toHaveBeenCalledOnce();
      });

      await scheduleTicked("Schedule 1 guest");

      expect(calls.scheduleGuests.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        guestIds: [linus.id],
      });
      await screen.findByRole("button", { name: "Invite guest" });
      expect(screen.queryByText("1 selected")).toBeNull();
      expect(calls.scheduleAll).not.toHaveBeenCalled();
      await waitFor(() => {
        expect(calls.options).toHaveBeenCalledTimes(2);
        expect(
          queryClient.getQueryState(["guest", "list", { input: {} }])
            ?.isInvalidated
        ).toBe(true);
      });
    });

    it("schedules ticked guests a search has hidden", async () => {
      renderSection({ guests });
      await tick(linus);
      await tick(barbara);
      await searchFor("linus");
      expect(guestCells()).toEqual([cell(linus)]);

      await scheduleTicked("Schedule 2 guests");

      const [input] = calls.scheduleGuests.mock.calls[0] ?? [];
      expect(input.guestIds.toSorted()).toEqual([linus.id, barbara.id]);
    });

    it("schedules ticked guests a status has hidden", async () => {
      renderSection({ guests });
      await tick(linus);
      await pickOption("Status", "Confirmed (1)");
      await waitFor(() => {
        expect(guestCells()).toEqual([cell(ada)]);
      });

      await scheduleTicked("Schedule 1 guest");

      expect(calls.scheduleGuests.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        guestIds: [linus.id],
      });
    });

    it("cannot be pressed again while it is under way", async () => {
      calls.scheduleGuests.mockImplementation(neverSettles);
      renderSection({ guests });
      await tick(linus);

      await scheduleTicked("Schedule 1 guest");

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Schedule 1 guest" })
        ).toHaveProperty("disabled", true);
      });
    });

    it("says why it failed and keeps the selection", async () => {
      calls.scheduleGuests.mockRejectedValue(new Error("The event is gone"));
      renderSection({ guests });
      await tick(linus);

      await scheduleTicked("Schedule 1 guest");

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledExactlyOnceWith(
          "The event is gone"
        );
      });
      screen.getByText("1 selected");
      screen.getByRole("button", { name: "Schedule 1 guest" });
      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.warning).not.toHaveBeenCalled();
    });
  });

  describe.each([
    {
      name: "the toolbar",
      press: async () => {
        await tick(linus);
        fireEvent.click(
          screen.getByRole("button", { name: "Schedule 1 guest" })
        );
      },
    },
    {
      name: "a guest's own menu",
      press: async () => {
        await scheduleFromMenu(linus);
      },
    },
  ])("the outcome of scheduling from $name", ({ press: pressSchedule }) => {
    it.each([
      {
        description: "Check them, then send.",
        kind: "success",
        result: { scheduled: 2, unplaced: 0 },
        title: "Drafted meetings for 2 guests",
      },
      {
        description:
          "2 guests couldn't be placed: none of their times are free any more. We email each guest once when this happens.",
        kind: "warning",
        result: { scheduled: 1, unplaced: 2 },
        title: "Drafted meetings for 1 guest",
      },
      {
        description:
          "1 guest couldn't be placed: none of their times are free any more. We email each guest once when this happens.",
        kind: "warning",
        result: { scheduled: 0, unplaced: 1 },
        title: "No one could be placed",
      },
    ] as const)(
      "is told for $result.scheduled placed and $result.unplaced not",
      async ({ description, kind, result, title }) => {
        calls.scheduleGuests.mockResolvedValue(result);
        renderSection();

        await pressSchedule();

        await waitFor(() => {
          expect(toast[kind]).toHaveBeenCalledExactlyOnceWith(title, {
            description,
          });
        });
        expect(toast.error).not.toHaveBeenCalled();
      }
    );
  });

  it.each([linus, barbara])(
    "schedules one waiting guest ($status) from their own menu, whoever is ticked",
    async (guest) => {
      renderSection({ guests: [grace, linus, barbara] });
      await tick(grace);

      await scheduleFromMenu(guest);

      await waitFor(() => {
        expect(calls.scheduleGuests.mock.calls.map(([input]) => input)).toEqual(
          [{ eventId: EVENT_ID, guestIds: [guest.id] }]
        );
      });
    }
  );

  it("says why scheduling from a guest's own menu failed", async () => {
    calls.scheduleGuests.mockRejectedValue(new Error("The event is gone"));
    renderSection();

    await scheduleFromMenu(linus);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith("The event is gone");
    });
  });

  it("leaves scheduling to organisers", async () => {
    renderSection({ event: eventFixture({ role: "host" }), meetings: [draft] });

    await rowOf("Grace Hopper");
    expect(screen.queryByRole("button", { name: SCHEDULE })).toBeNull();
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

    const checkedItems = (menu: HTMLElement): (string | null)[] =>
      within(menu)
        .getAllByRole("menuitemradio", { checked: true })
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

    it("marks no teams when the event has none", async () => {
      renderSection(NO_TEAMS);

      expect(
        within(await itemOf("Grace Hopper")).queryByRole("img", { name: "All" })
      ).toBeNull();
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
        "Unscheduled (1)",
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

    it.each(ROLES)(
      "shows the %s the day each guest was created, in the event's time zone",
      async (role) => {
        renderSection({
          event: eventFixture({ role }),
          guests: [{ ...ada, createdAt: LATE_ON_4TH }],
        });

        expect((await itemOf("Ada Lovelace")).textContent).toContain(
          "Created 05/01/2027"
        );
      }
    );

    it("still lists every guest, without a date, when none has a created date", async () => {
      renderSection({
        guests: [grace, alan, ada, linus].map(withoutCreatedAt),
      });

      await itemOf("Grace Hopper");
      expect(guestNames()).toEqual(
        [grace, alan, ada, linus].map(({ name }) => name)
      );
      expect(screen.queryByText(CREATED)).toBeNull();
      expect(screen.queryByText(INVALID_DATE)).toBeNull();
    });

    it("opens with the newest guest first, and flips from the sort menu", async () => {
      renderSection();

      await itemOf("Grace Hopper");
      expect(guestNames()).toEqual(
        [ada, linus, grace, alan].map(({ name }) => name)
      );

      const menu = await openMenu("Sort");
      expect(checkedItems(menu)).toEqual(["Created", "Descending"]);
      press(within(menu).getByRole("menuitemradio", { name: "Ascending" }));
      await waitFor(() => {
        expect(guestNames()).toEqual(
          [alan, grace, linus, ada].map(({ name }) => name)
        );
      });
    });

    it("keeps the direction between other fields, but starts Created at newest first", async () => {
      renderSection();
      const menu = await openMenu("Sort");
      const pick = async (name: string, checked: string[]) => {
        press(within(menu).getByRole("menuitemradio", { name }));
        await waitFor(() => {
          expect(checkedItems(menu)).toEqual(checked);
        });
      };

      await pick("Guest", ["Guest", "Ascending"]);
      await pick("Status", ["Status", "Ascending"]);
      await pick("Created", ["Created", "Descending"]);
      await pick("Status", ["Status", "Ascending"]);
      await pick("Descending", ["Status", "Descending"]);
      await pick("Guest", ["Guest", "Descending"]);
    });

    it("sorts by a field from a menu, then reverses it", async () => {
      renderSection();

      await itemOf("Grace Hopper");
      // The menu stays open, so a field and its order can be picked in one go.
      const menu = await openMenu("Sort");
      expect(menuItems(menu)).toEqual([
        "Created",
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
          expect(description).toContain(DIALOG_TIME_ZONE_NOTE);
          within(dialog).getByRole("button", { name: "Close" });
          if (part === "day") {
            await within(dialog).findByRole("grid");
          } else {
            await within(dialog).findByRole("group", { name: "Hour" });
          }
        }
      );

      it("names only the meeting to somebody in the event's own time zone", async () => {
        viewer.timeZone = "Asia/Singapore";
        renderSection();

        await openWhen(DRAFT_NAME, "day");
        const dialog = await screen.findByRole("dialog", {
          name: "Move meeting",
        });

        within(dialog).getByText(`${DRAFT_NAME}.`);
      });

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

    // The phone's one toolbar until guests are being selected, and what it holds.
    const expectActions = async (names: string[]): Promise<HTMLElement> => {
      const bar = await findToolbar();
      const buttons = within(bar).getAllByRole("button");
      expect(buttons.map((button) => button.textContent)).toEqual(names);
      expect(screen.getAllByRole("toolbar")).toEqual([bar]);
      for (const name of names) {
        expect(screen.getAllByRole("button", { name })).toHaveLength(1);
      }

      return bar;
    };

    it("puts search, the menus and the view above the list, and Select then Invite guest after it", async () => {
      renderSection();

      await itemOf("Grace Hopper");
      const bar = await expectActions(["Select", "Invite guest"]);
      expectInOrder([
        screen.getByRole("searchbox", { name: "Search guests" }),
        screen.getByRole("button", { name: "Filter" }),
        screen.getByRole("button", { name: "Sort" }),
        screen.getByRole("tablist", { name: "View" }),
        screen.getByRole("list", { name: "Guests" }),
        bar,
      ]);
      expect(screen.queryByRole("button", { name: SCHEDULE })).toBeNull();
      expect(screen.queryByRole("checkbox")).toBeNull();
    });

    it("has only Invite guest after the calendar", async () => {
      renderSection({ view: "calendar" });

      const meeting = await screen.findByRole("button", {
        name: `Grace Hopper, ${DRAFT_NAME}`,
      });
      expectInOrder([meeting, await expectActions(["Invite guest"])]);
      expect(screen.queryByRole("button", { name: "Sort" })).toBeNull();
    });

    it("keeps the actions after the message when no guests match", async () => {
      renderSection();

      await itemOf("Grace Hopper");
      fireEvent.change(
        screen.getByRole("searchbox", { name: "Search guests" }),
        { target: { value: "nobody" } }
      );

      const message = await screen.findByText("No guests match");
      expectInOrder([message, await expectActions(["Select", "Invite guest"])]);
    });

    it.each(["table", "calendar"] as const)(
      "gives organisers, but not hosts, a toolbar with the %s view",
      async (view) => {
        const { unmount } = renderSection({ meetings: [draft], view });
        await findToolbar();
        unmount();

        renderSection({
          event: eventFixture({ role: "host" }),
          meetings: [draft],
          view,
        });

        await screen.findByRole("tablist", { name: "View" });
        expect(screen.queryByRole("toolbar")).toBeNull();
        expect(
          screen.queryByRole("button", { name: "Invite guest" })
        ).toBeNull();
      }
    );

    it("invites a guest from the toolbar", async () => {
      renderSection();

      fireEvent.click(
        within(await findToolbar()).getByRole("button", {
          name: "Invite guest",
        })
      );
      const dialog = within(
        await screen.findByRole("dialog", { name: "Invite a guest" })
      );
      fireEvent.change(dialog.getByLabelText("Email"), {
        target: { value: "new@example.com" },
      });
      fireEvent.click(dialog.getByRole("button", { name: "Send invite" }));

      await waitFor(() => {
        expect(calls.invite.mock.calls[0]?.[0]).toMatchObject({
          eventId: EVENT_ID,
          email: "new@example.com",
        });
      });
    });

    it("schedules a waiting guest from their own menu", async () => {
      renderSection();

      const menu = await openMenu("Guest actions, Linus Torvalds");
      expect(
        within(menu)
          .getAllByRole("menuitem")
          .map((item) => item.textContent)
      ).toEqual(["Select guest", "Schedule guest", "Remove guest"]);
      fireEvent.click(
        within(menu).getByRole("menuitem", { name: "Schedule guest" })
      );

      await waitFor(() => {
        expect(calls.scheduleGuests.mock.calls[0]?.[0]).toEqual({
          eventId: EVENT_ID,
          guestIds: [linus.id],
        });
        expect(toast.success).toHaveBeenCalledExactlyOnceWith(
          "Drafted meetings for 1 guest",
          { description: "Check them, then send." }
        );
      });
    });

    it("notes the time zone once, at the foot of the list", async () => {
      const many = Array.from({ length: 30 }, (_, index) =>
        waitingGuest(index)
      );
      renderSection({ guests: many, meetings: [] });

      await itemOf("Guest 00");
      const list = screen.getByRole("list", { name: "Guests" });
      expectInOrder([list, onlyZoneNote()]);
      expectInOrder([list, screen.getByText("Showing 25 of 30")]);
    });

    it.each(["organiser", "host"] as const)(
      "keeps the %s's search, menus and view, without Select, when there are no guests",
      async (role) => {
        renderSection({
          event: eventFixture({ role }),
          guests: [],
          meetings: [],
        });

        const message = await screen.findByText("No responses yet");
        expectInOrder([
          screen.getByRole("searchbox", { name: "Search guests" }),
          screen.getByRole("button", { name: "Filter" }),
          screen.getByRole("button", { name: "Sort" }),
          screen.getByRole("tablist", { name: "View" }),
          message,
        ]);
        expect(screen.queryByRole("button", { name: "Select" })).toBeNull();
        expect(
          screen.queryAllByRole("button", { name: "Invite guest" })
        ).toHaveLength(role === "organiser" ? 1 : 0);
        expect(menuItems(await openMenu("Filter"))).toEqual(NO_GUEST_COUNTS);
      }
    );

    it("shows the event's empty calendar when there are no guests", async () => {
      renderSection({ guests: [], meetings: [], view: "calendar" });

      await screen.findByRole("table", { name: "Meetings by day and time" });
      onlyZoneNote();
      screen.getByRole("searchbox", { name: "Search guests" });
      screen.getByRole("button", { name: "Filter" });
      screen.getByRole("tablist", { name: "View" });
      await expectActions(["Invite guest"]);
      expect(screen.queryByText("No responses yet")).toBeNull();
    });

    it("clears the search and status when no guests match", async () => {
      renderSection();

      press(
        within(await openMenu("Filter")).getByRole("menuitemradio", {
          name: "Scheduled (2)",
        })
      );
      const search = screen.getByRole<HTMLInputElement>("searchbox", {
        name: "Search guests",
      });
      fireEvent.change(search, { target: { value: "nobody" } });
      fireEvent.click(
        await screen.findByRole("button", { name: "Clear filters" })
      );

      await itemOf("Ada Lovelace");
      expect(guestNames()).toHaveLength(4);
      expect(search.value).toBe("");
      screen.getByRole("button", { name: "Filter" });
    });

    it("leaves out the time zone when no guests match", async () => {
      renderSection();

      await itemOf("Grace Hopper");
      fireEvent.change(
        screen.getByRole("searchbox", { name: "Search guests" }),
        { target: { value: "nobody" } }
      );

      await screen.findByText("No guests match");
      expect(screen.queryByText(ANY_TIME_ZONE_NOTE)).toBeNull();
    });

    it("leaves out the checkboxes until selecting", async () => {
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
      expect(screen.queryByRole("button", { name: "First page" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Last page" })).toBeNull();
      expect(
        screen.queryByRole("combobox", { name: "Rows per page" })
      ).toBeNull();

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

    describe("selecting guests", () => {
      const startSelecting = async (): Promise<HTMLElement> => {
        fireEvent.click(await screen.findByRole("button", { name: "Select" }));

        return await screen.findByRole("toolbar", {
          name: "Selection actions",
        });
      };

      const selectionBar = (): HTMLElement =>
        screen.getByRole("toolbar", { name: "Selection actions" });

      const pressInBar = (name: string) => {
        fireEvent.click(within(selectionBar()).getByRole("button", { name }));
      };

      const expectStatus = async (text: string) => {
        await waitFor(() => {
          expect(screen.getByRole("status").textContent).toBe(text);
        });
      };

      const isChecked = (guest: Guest): string | null =>
        screen
          .getByRole("checkbox", { name: `Select ${guest.name}` })
          .getAttribute("aria-checked");

      const pressGuest = (guest: Guest) => {
        fireEvent.click(
          screen.getByRole("checkbox", { name: `Select ${guest.name}` })
        );
      };

      const searchList = (query: string) => {
        fireEvent.change(
          screen.getByRole("searchbox", { name: "Search guests" }),
          { target: { value: query } }
        );
      };

      const filterBy = async (name: string) => {
        const menu = await openMenu("Filter");
        press(within(menu).getByRole("menuitemradio", { name }));
      };

      const confirmIn = async (dialogName: string, button: string) => {
        const dialog = await screen.findByRole("alertdialog", {
          name: dialogName,
        });
        fireEvent.click(within(dialog).getByRole("button", { name: button }));
      };

      const expectNotSelecting = async () => {
        await expectActions(["Select", "Invite guest"]);
        expect(screen.queryByRole("checkbox")).toBeNull();
        expect(screen.queryByRole("status")).toBeNull();
        screen.getByRole("button", { name: `Meeting actions, ${DRAFT_NAME}` });
      };

      describe("entering", () => {
        it("offers Select to organisers but not to hosts", async () => {
          const { unmount } = renderSection({ meetings: [draft] });
          await screen.findByRole("button", { name: "Select" });
          unmount();

          renderSection({
            event: eventFixture({ role: "host" }),
            meetings: [draft],
          });

          await itemOf("Grace Hopper");
          expect(screen.queryByRole("button", { name: "Select" })).toBeNull();
        });

        it("offers Select in the list but not on the calendar", async () => {
          renderWithRouter(<SwitchingSection />);
          await screen.findByRole("button", { name: "Select" });

          fireEvent.click(screen.getByRole("tab", { name: "Calendar" }));

          await waitFor(() => {
            expect(screen.queryByRole("button", { name: "Select" })).toBeNull();
          });
          screen.getByRole("button", { name: "Invite guest" });
        });

        it("starts from the Select button with nobody selected", async () => {
          renderSection();

          await startSelecting();

          await expectStatus("0 selected");
          for (const guest of [grace, alan, ada, linus]) {
            expect(isChecked(guest)).toBe("false");
          }
        });

        it.each([
          { guest: linus, menuName: "Guest actions, Linus Torvalds" },
          { guest: grace, menuName: `Meeting actions, ${DRAFT_NAME}` },
          { guest: ada, menuName: `Meeting actions, ${SENT_NAME}` },
        ])(
          "starts from the menu of $guest.name with only them selected",
          async ({ guest, menuName }) => {
            renderSection();

            const menu = await openMenu(menuName);
            const [first] = within(menu).getAllByRole("menuitem");
            expect(first?.textContent).toBe("Select guest");
            fireEvent.click(
              within(menu).getByRole("menuitem", { name: "Select guest" })
            );

            await screen.findByRole("toolbar", { name: "Selection actions" });
            await expectStatus("1 selected");
            for (const other of [grace, alan, ada, linus]) {
              expect(isChecked(other)).toBe(String(other.id === guest.id));
            }
          }
        );

        it("selects only the guest whose row it is on a group meeting", async () => {
          const group = meetingFixture({
            guests: [...draft.guests, ...flagged.guests],
          });
          renderSection({
            guests: [grace, { ...alan, meetingId: group.id }],
            meetings: [group],
          });

          fireEvent.click(
            within(await itemOf("Alan Turing")).getByRole("button", {
              name: `Meeting actions, ${DRAFT_NAME}`,
            })
          );
          fireEvent.click(
            await screen.findByRole("menuitem", { name: "Select guest" })
          );

          await screen.findByRole("toolbar", { name: "Selection actions" });
          await expectStatus("1 selected");
          expect(isChecked(alan)).toBe("true");
          expect(isChecked(grace)).toBe("false");
        });
      });

      describe("while selecting", () => {
        it("puts only the selection toolbar after the list, holding just Cancel", async () => {
          renderSection();

          const bar = await startSelecting();

          expect(within(bar).getAllByRole("button")).toEqual([
            within(bar).getByRole("button", { name: "Cancel" }),
          ]);
          expect(screen.getAllByRole("toolbar")).toEqual([bar]);
          expectInOrder([screen.getByRole("list", { name: "Guests" }), bar]);
          for (const name of [
            "Select",
            "Invite guest",
            "Select all",
            "Clear all",
            "Done",
          ]) {
            expect(screen.queryByRole("button", { name })).toBeNull();
          }
        });

        it("counts the selected between Sort and the view, only while selecting", async () => {
          renderSection();
          await itemOf("Grace Hopper");
          expect(screen.queryByRole("status")).toBeNull();

          await startSelecting();

          await expectStatus("0 selected");
          expectInOrder([
            screen.getByRole("searchbox", { name: "Search guests" }),
            screen.getByRole("button", { name: "Filter" }),
            screen.getByRole("button", { name: "Sort" }),
            screen.getByRole("status"),
            screen.getByRole("tablist", { name: "View" }),
            screen.getByRole("list", { name: "Guests" }),
          ]);
        });

        it("gives each guest's item one checkbox, named for them", async () => {
          renderSection({ guests: [grace, alan, ada, linus, invited] });

          await startSelecting();

          for (const label of [
            "Grace Hopper",
            "Alan Turing",
            "Ada Lovelace",
            "Linus Torvalds",
            "brian@example.com",
          ]) {
            const item = within(screen.getByRole("listitem", { name: label }));
            expect(item.getAllByRole("checkbox")).toEqual([
              item.getByRole("checkbox", { name: `Select ${label}` }),
            ]);
          }
        });

        it("selects and deselects a guest by pressing them, counting the selected", async () => {
          renderSection();
          await startSelecting();

          await tick(grace);
          await tick(linus);
          await expectStatus("2 selected");
          expect(isChecked(grace)).toBe("true");
          expect(isChecked(linus)).toBe("true");
          expect(isChecked(ada)).toBe("false");

          await tick(grace);
          await expectStatus("1 selected");
          expect(isChecked(grace)).toBe("false");

          await tick(linus);
          await expectStatus("0 selected");
        });

        it("selects and deselects a guest with Space", async () => {
          renderSection();
          await startSelecting();
          const control = screen.getByRole("checkbox", {
            name: "Select Grace Hopper",
          });
          expect(control.tabIndex).toBe(0);

          pressSpace(control);
          await waitFor(() => {
            expect(isChecked(grace)).toBe("true");
          });

          pressSpace(
            screen.getByRole("checkbox", { name: "Select Grace Hopper" })
          );
          await waitFor(() => {
            expect(isChecked(grace)).toBe("false");
          });
        });

        it("shows each meeting as plain text, with no menus or fields", async () => {
          const unfilled = { ...draft, hosts: [] };
          renderSection({ meetings: [unfilled, flagged, sent] });

          await startSelecting();

          const list = within(screen.getByRole("list", { name: "Guests" }));
          expect(list.queryByRole("button")).toBeNull();
          expect(list.queryByRole("combobox")).toBeNull();
          const adaItem = within(await itemOf("Ada Lovelace"));
          for (const text of [
            ada.email,
            "Confirmed",
            "Sun 10/01",
            "09:00–09:30",
            "Seminar Room 1",
            "Hedy Lamarr",
            "second@example.com",
          ]) {
            adaItem.getByText(text);
          }
          const graceItem = within(await itemOf("Grace Hopper"));
          graceItem.getByText("Online");
          graceItem.getByText("No interviewer");
        });

        it("still warns of a busy interviewer, a busy room and a meeting needing attention", async () => {
          calls.options.mockResolvedValue([
            { ...meetingOptions[0], hostIds: [KATHERINE] },
            { ...meetingOptions[1], roomIds: [] },
          ]);
          renderSection();

          await startSelecting();

          await within(await itemOf("Grace Hopper")).findByRole("img", {
            name: "Hedy Lamarr is busy at this time",
          });
          await within(await itemOf("Ada Lovelace")).findByRole("img", {
            name: "Seminar Room 1 is busy at this time",
          });
          within(await itemOf("Alan Turing")).getByRole("img", {
            name: "Needs attention",
          });
        });
      });

      describe("acting on the selected guests", () => {
        const guests = [grace, alan, ada, linus, barbara, invited];

        it("offers actions only while someone is selected", async () => {
          renderSection();
          await startSelecting();
          const buttonCount = () =>
            within(selectionBar()).getAllByRole("button").length;
          expect(buttonCount()).toBe(1);

          await tick(grace);
          await waitFor(() => {
            expect(buttonCount()).toBe(3);
          });
          expect(screen.getAllByRole("toolbar")).toEqual([selectionBar()]);

          await tick(grace);
          await waitFor(() => {
            expect(buttonCount()).toBe(1);
          });
          within(selectionBar()).getByRole("button", { name: "Cancel" });
        });

        it.each([
          {
            case: "waiting guests",
            chosen: [linus, barbara],
            actions: [
              ["Remove", "Remove 2 guests"],
              ["Schedule", "Schedule 2 guests"],
            ],
          },
          {
            case: "a guest with a draft ready",
            chosen: [grace],
            actions: [
              ["Remove", "Remove 1 guest"],
              ["Send", "Send 1 meeting"],
            ],
          },
          {
            case: "a draft needing attention",
            chosen: [grace, alan],
            actions: [["Remove", "Remove 2 guests"]],
          },
          {
            case: "a waiting guest and a draft",
            chosen: [linus, grace],
            actions: [["Remove", "Remove 2 guests"]],
          },
          {
            case: "a confirmed guest",
            chosen: [ada],
            actions: [["Remove", "Remove 1 guest"]],
          },
        ])(
          "offers $case only what applies, in short words with full names",
          async ({ actions, chosen }) => {
            renderSection({ guests });
            await startSelecting();

            for (const guest of chosen) {
              pressGuest(guest);
            }

            const bar = within(selectionBar());
            const buttons = [["Cancel", "Cancel"], ...actions].map(
              ([text = "", name = ""]) => {
                const button = bar.getByRole("button", { name });
                // Exact, so a longer visible label does not count.
                expect(bar.getByText(text).closest("button")).toBe(button);

                return button;
              }
            );
            expect(bar.getAllByRole("button")).toEqual(buttons);
          }
        );

        it("keeps guests selected, and acts on them, once a search hides everyone", async () => {
          renderSection();
          await startSelecting();
          await tick(grace);
          await tick(ada);

          searchList("nobody");
          const message = await screen.findByText("No guests match");
          await expectStatus("2 selected");
          expectInOrder([message, selectionBar()]);
          fireEvent.click(
            within(selectionBar()).getByRole("button", {
              name: "Remove 2 guests",
            })
          );
          await confirmIn("Remove 2 guests?", "Remove guests");

          await waitFor(() => {
            expect(
              calls.remove.mock.calls.map(([input]) => input.guestId).toSorted()
            ).toEqual([grace.id, ada.id].toSorted());
          });
        });

        it("keeps guests selected once a status hides them", async () => {
          renderSection();
          await startSelecting();
          await tick(linus);

          await filterBy("Confirmed (1)");
          await waitFor(() => {
            expect(guestNames()).toEqual(["Ada Lovelace"]);
          });

          await expectStatus("1 selected");
          fireEvent.click(
            await screen.findByRole("button", { name: "Schedule 1 guest" })
          );
          await waitFor(() => {
            expect(calls.scheduleGuests.mock.calls[0]?.[0]).toEqual({
              eventId: EVENT_ID,
              guestIds: [linus.id],
            });
          });
        });

        it("cannot schedule again while it is under way", async () => {
          calls.scheduleGuests.mockImplementation(neverSettles);
          renderSection();
          await startSelecting();
          await tick(linus);

          const name = "Schedule 1 guest";
          fireEvent.click(within(selectionBar()).getByRole("button", { name }));

          await waitFor(() => {
            expect(screen.getByRole("button", { name })).toHaveProperty(
              "disabled",
              true
            );
          });
          await expectStatus("1 selected");
        });
      });

      describe("leaving", () => {
        const select = async (guest: Guest, action: string) => {
          await startSelecting();
          await tick(guest);
          fireEvent.click(
            within(selectionBar()).getByRole("button", { name: action })
          );
        };

        const expectStillSelected = async (guest: Guest) => {
          await screen.findByRole("toolbar", { name: "Selection actions" });
          await expectStatus("1 selected");
          expect(isChecked(guest)).toBe("true");
        };

        it("ends with Cancel, forgetting who was selected", async () => {
          renderSection();
          await startSelecting();
          await tick(grace);

          pressInBar("Cancel");

          await expectNotSelecting();
          await startSelecting();
          await expectStatus("0 selected");
          expect(isChecked(grace)).toBe("false");
        });

        it("ends on the calendar, and stays ended back on the list", async () => {
          renderWithRouter(<SwitchingSection />);
          await startSelecting();
          await tick(grace);

          fireEvent.click(screen.getByRole("tab", { name: "Calendar" }));
          await expectActions(["Invite guest"]);

          fireEvent.click(screen.getByRole("tab", { name: "List" }));
          await itemOf("Grace Hopper");
          await expectNotSelecting();
          await startSelecting();
          await expectStatus("0 selected");
        });

        it("ends once the guests are removed", async () => {
          renderSection();
          await select(ada, "Remove 1 guest");
          await confirmIn("Remove 1 guest?", "Remove guest");

          await expectNotSelecting();
          expect(calls.remove.mock.calls.map(([input]) => input)).toEqual([
            { eventId: EVENT_ID, guestId: ada.id },
          ]);
          expect(toast.success).toHaveBeenCalledExactlyOnceWith(
            "1 guest removed"
          );
        });

        it("ends once the guests are scheduled", async () => {
          renderSection();
          await select(linus, "Schedule 1 guest");

          await expectNotSelecting();
          expect(calls.scheduleGuests.mock.calls[0]?.[0]).toEqual({
            eventId: EVENT_ID,
            guestIds: [linus.id],
          });
          expect(toast.success).toHaveBeenCalledExactlyOnceWith(
            "Drafted meetings for 1 guest",
            { description: "Check them, then send." }
          );
        });

        it("ends once the meetings are sent", async () => {
          renderSection();
          await select(grace, "Send 1 meeting");
          await confirmIn("Send 1 meeting?", "Send");

          await expectNotSelecting();
          expect(calls.send.mock.calls[0]?.[0]).toEqual({
            eventId: EVENT_ID,
            meetingIds: [draft.id],
          });
          expect(toast.success).toHaveBeenCalledExactlyOnceWith(
            "1 meeting sent"
          );
        });

        it("keeps the selection when scheduling fails", async () => {
          calls.scheduleGuests.mockRejectedValue(
            new Error("The event is gone")
          );
          renderSection();
          await select(linus, "Schedule 1 guest");

          await waitFor(() => {
            expect(toast.error).toHaveBeenCalledExactlyOnceWith(
              "The event is gone"
            );
          });
          await expectStillSelected(linus);
        });

        it.each([
          {
            action: "Remove 1 guest",
            call: calls.remove,
            cancel: "Keep guest",
            confirm: "Remove guest",
          },
          {
            action: "Send 1 meeting",
            call: calls.send,
            cancel: "Not now",
            confirm: "Send",
          },
        ])(
          "keeps the selection when $action is cancelled or fails",
          async ({ action, call, cancel, confirm }) => {
            call.mockRejectedValue(new Error("The event is gone"));
            renderSection();
            await select(grace, action);
            await confirmIn(`${action}?`, cancel);
            await expectStillSelected(grace);
            expect(call).not.toHaveBeenCalled();

            fireEvent.click(
              within(selectionBar()).getByRole("button", { name: action })
            );
            await confirmIn(`${action}?`, confirm);
            await waitFor(() => {
              expect(toast.error).toHaveBeenCalledExactlyOnceWith(
                "The event is gone"
              );
            });
            await confirmIn(`${action}?`, cancel);

            await expectStillSelected(grace);
          }
        );
      });
    });
  });
});
