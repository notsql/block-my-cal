import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Member } from "@/routes/_auth/events/$eventId/-components/people-types";
import type { Guest } from "@/routes/_auth/events/$eventId/-components/schedule/guest-types";
import type { Meeting } from "@/routes/_auth/events/$eventId/-components/schedule/meeting-types";
import { ScheduleSection } from "@/routes/_auth/events/$eventId/-components/schedule/schedule-section";
import type { ScheduleView } from "@/routes/_auth/events/$eventId/-components/schedule/schedule-view";
import { renderWithRouter } from "../../../../../../render-with-router";

import { eventFixture } from "../event-fixture";
import { guestFixture } from "./guest-fixture";
import { EVENT_ID, meetingFixture, teams } from "./meeting-fixture";

const { calls } = vi.hoisted(() => ({
  calls: {
    cancel: vi.fn(),
    invite: vi.fn(),
    move: vi.fn(),
    options: vi.fn(),
    times: vi.fn(),
    reassign: vi.fn(),
    release: vi.fn(),
    remove: vi.fn(),
    scheduleAll: vi.fn(),
    send: vi.fn(),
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
      guest: {
        invite: mutation(calls.invite),
        remove: mutation(calls.remove),
        list: { key: () => ["guest", "list"] },
      },
    },
  };
});

const HOSTS_TOLD = /hosts/u;
const CANCELLED_EMAIL = /email them that it is cancelled/u;
const ANY_ACTIONS = /Meeting actions/u;
const DRAFT_NAME = "Sat 09/01 10:00–10:30";
const FLAGGED_NAME = "Sat 09/01 11:00–11:30";
const SENT_NAME = "Sun 10/01 09:00–09:30";
const WAITING = /waiting/u;
const EDITABLE = /^(?:Interviewer|Room)/u;
const WHEN = /^When, /u;
const JAN_9 = /January 9th/u;
const JAN_10 = /January 10th/u;
const JAN_11 = /January 11th/u;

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
  view = "table",
}: {
  event?: ReturnType<typeof eventFixture>;
  guests?: Guest[];
  meetings?: Meeting[];
  onViewChange?: (view: ScheduleView) => void;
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
    />
  );

const rowOf = async (guestName: string): Promise<HTMLElement> => {
  const row = (await screen.findByText(guestName)).closest("tr");

  if (row === null) {
    throw new Error(`No row for ${guestName}`);
  }

  return row;
};

// Each row's guest cell: their name, then their email under it.
const guestCells = (): (string | undefined)[] =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => row.querySelector("th")?.textContent);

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

const pickOption = async (select: string, option: string) => {
  const list = await openSelect(select);
  const item = within(list).getByRole("option", { name: option });

  // A mouse pick starts on the item, so the press comes before the click.
  fireEvent.pointerDown(item);
  fireEvent.click(item);
};

// Opens a meeting's When picker and picks a day, leaving its times showing.
const pickDay = async (meetingName: string, day: RegExp) => {
  fireEvent.click(
    await screen.findByRole("button", { name: `When, ${meetingName}` })
  );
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
    expect(row.querySelector("th")?.textContent).toBe(cell(ada));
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
    within(row).getByText("Accepted");
    expect(columnHeadings()).toEqual(
      expect.arrayContaining([
        "Guest",
        "When",
        "Interviewer 1",
        "Interviewer 2",
        "Room",
        "Status",
      ])
    );
  });

  it("puts meetings in time order, then guests still waiting", async () => {
    renderSection();

    await rowOf("Grace Hopper");

    expect(guestCells()).toEqual([grace, alan, ada, linus].map(cell));
    within(await rowOf("Linus Torvalds")).getByText("Waiting for a meeting");
  });

  it("drops the room column for online events", async () => {
    renderSection({ event: eventFixture({ format: "online" }) });

    await rowOf("Grace Hopper");
    expect(columnHeadings()).not.toContain("Room");
  });

  it("flags meetings that need attention", async () => {
    renderSection();

    within(await rowOf("Alan Turing")).getByText("Needs attention");
    expect(
      within(await rowOf("Grace Hopper")).queryByText("Needs attention")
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

    fireEvent.change(
      await screen.findByRole("searchbox", { name: "Search guests" }),
      { target: { value: "turing" } }
    );

    screen.getByText("Alan Turing");
    expect(screen.queryByText("Grace Hopper")).toBeNull();
  });

  it("filters by status, with a count for each", async () => {
    renderSection();

    const status = await screen.findByRole("combobox", { name: "Status" });
    within(status).getByRole("option", { name: "Everyone (4)" });
    within(status).getByRole("option", { name: "Needs attention (1)" });
    within(status).getByRole("option", { name: "Meeting drafted (2)" });

    fireEvent.change(status, { target: { value: "attention" } });

    screen.getByText("Alan Turing");
    expect(screen.queryByText("Grace Hopper")).toBeNull();
  });

  it("says when nothing matches", async () => {
    renderSection();

    fireEvent.change(
      await screen.findByRole("searchbox", { name: "Search guests" }),
      { target: { value: "nobody" } }
    );

    screen.getByText("No guests match.");
  });

  it("sends the drafts that are ready, after a warning about emails", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("button", { name: "Select all drafts" })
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

  it("sends a draft picked by hand", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("checkbox", {
        name: `Select meeting, ${DRAFT_NAME}`,
      })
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

  it("will not select a draft that needs attention", async () => {
    renderSection();

    const box = await screen.findByRole("checkbox", {
      name: `Select meeting, ${FLAGGED_NAME}`,
    });

    expect(
      box.getAttribute("aria-disabled") ?? box.getAttribute("disabled")
    ).not.toBeNull();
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

  it("warns that removing a guest with a sent meeting emails them", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("button", { name: "Remove Ada Lovelace" })
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Remove Ada Lovelace?",
    });
    within(dialog).getByText(CANCELLED_EMAIL);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Remove guest" })
    );

    await waitFor(() => {
      expect(calls.remove.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        guestId: ada.id,
      });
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

  it("invites a guest by name and email", async () => {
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
    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: { value: "Ada Lovelace" },
    });
    fireEvent.change(within(dialog).getByLabelText("Email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Send invite" })
    );

    await waitFor(() => {
      expect(calls.invite.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        name: "Ada Lovelace",
        email: "ada@example.com",
      });
    });
  });

  it("switches between the table and the calendar", async () => {
    const onViewChange = vi.fn();
    renderSection({ onViewChange });

    await screen.findByRole("button", { name: "Table", pressed: true });
    fireEvent.click(screen.getByRole("button", { name: "Calendar" }));

    expect(onViewChange).toHaveBeenCalledWith("calendar");
  });

  it("shows the meetings of the guests shown on the calendar", async () => {
    renderSection({ view: "calendar" });

    fireEvent.change(
      await screen.findByRole("searchbox", { name: "Search guests" }),
      { target: { value: "ada" } }
    );

    await screen.findByRole("table", { name: "Meetings by day and time" });
    screen.getByRole("button", { name: `Ada Lovelace, ${SENT_NAME}` });
    expect(
      screen.queryByRole("button", { name: `Grace Hopper, ${DRAFT_NAME}` })
    ).toBeNull();
  });

  it("swaps an interviewer on a draft straight away", async () => {
    renderSection();

    await pickOption(`Interviewer 1, ${DRAFT_NAME}`, "Katherine Johnson");

    await waitFor(() => {
      expect(calls.swapHost.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: draft.id,
        fromMemberId: HEDY,
        toMemberId: KATHERINE,
      });
    });
  });

  it("lists the seat's interviewer, then hosts free at the meeting's time, then busy ones greyed out", async () => {
    renderSection();

    const list = await openSelect(`Interviewer 1, ${DRAFT_NAME}`);

    expect(optionsOf(list)).toEqual([
      "Hedy Lamarr",
      "Katherine Johnson",
      "second@example.comBusy",
    ]);
  });

  it("still swaps in a busy interviewer when picked", async () => {
    renderSection();

    await pickOption(`Interviewer 1, ${DRAFT_NAME}`, "second@example.comBusy");

    await waitFor(() => {
      expect(calls.swapHost.mock.calls[0]?.[0]).toMatchObject({
        toMemberId: "mbr_01jh0000000000000000000002",
      });
    });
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

  it("goes back to the first page when the search changes", async () => {
    const many = Array.from({ length: 30 }, (_, index) => waitingGuest(index));
    renderSection({ guests: many, meetings: [] });

    fireEvent.click(await screen.findByRole("button", { name: "Next page" }));
    await rowOf("Guest 29");
    fireEvent.change(screen.getByRole("searchbox", { name: "Search guests" }), {
      target: { value: "guest" },
    });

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

  it("has no one to schedule when every guest has a meeting", async () => {
    renderSection({ guests: [grace, alan, ada] });

    const button = await screen.findByRole("button", {
      name: "No guests waiting",
    });
    expect(
      button.getAttribute("aria-disabled") ?? button.getAttribute("disabled")
    ).not.toBeNull();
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
    expect(
      within(picker).getByRole("button", { name: "10:30" })
    ).toHaveProperty("disabled", true);
    fireEvent.click(within(picker).getByRole("button", { name: "10:00" }));

    await waitFor(() => {
      expect(calls.move.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: draft.id,
        startsAt: new Date("2027-01-10T02:00:00Z"),
        roomId: null,
      });
    });
  });

  it("greys out days with no time free", async () => {
    renderSection();

    await pickDay(DRAFT_NAME, JAN_9);
    fireEvent.click(screen.getByRole("button", { name: "Back to days" }));

    expect(screen.getByRole("button", { name: JAN_11 })).toHaveProperty(
      "disabled",
      true
    );
  });

  it("marks the times the guests chose", async () => {
    renderSection();

    const picker = await pickDay(DRAFT_NAME, JAN_9);

    within(picker).getByRole("button", { name: "14:00, guest's pick" });
    within(picker).getByRole("button", { name: "10:30" });
  });

  it("picks a busy time with the manual override on", async () => {
    renderSection();

    const picker = await pickDay(DRAFT_NAME, JAN_9);
    fireEvent.click(
      within(picker).getByRole("switch", { name: "Manual override" })
    );
    fireEvent.click(within(picker).getByRole("button", { name: "15:00" }));

    await waitFor(() => {
      expect(calls.move.mock.calls[0]?.[0]).toMatchObject({
        startsAt: new Date("2027-01-09T07:00:00Z"),
      });
    });
  });

  it("asks before moving a sent meeting, keeping its room", async () => {
    renderSection();

    const picker = await pickDay(SENT_NAME, JAN_10);
    fireEvent.click(
      within(picker).getByRole("button", { name: "11:00, guest's pick" })
    );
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

  it("lists the rooms free at the meeting's time, then busy ones greyed out", async () => {
    renderSection();

    const list = await openSelect(`Room, ${SENT_NAME}`);

    expect(optionsOf(list)).toEqual(["Seminar Room 1", "Lecture TheatreBusy"]);
  });

  it("moves an in-person meeting to another room at the same time", async () => {
    renderSection();

    await pickOption(`Room, ${SENT_NAME}`, "Lecture TheatreBusy");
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

  it("offers no room for an online meeting", async () => {
    renderSection();

    within(await rowOf("Grace Hopper")).getByText("Online");
    expect(
      screen.queryByRole("combobox", { name: `Room, ${DRAFT_NAME}` })
    ).toBeNull();
  });
});
