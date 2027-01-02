import type { GuestAnswer } from "@bmc/models/form-item";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Guest } from "@/routes/_auth/events/$eventId/-components/schedule/guest-types";
import type { Meeting } from "@/routes/_auth/events/$eventId/-components/schedule/meeting-types";
import { Route } from "@/routes/_auth/events/$eventId/responses/$guestId/index";
import { orpc } from "@/utils/orpc";

import { api, refusal, resetApi } from "../../../../../../api-fake";
import {
  aboutYou,
  diet,
  driver,
  experience,
  logistics,
  motivation,
  studentNumber,
} from "../../../../../../components/booking/form-fixture";
import { openRoute } from "../../../../../../open-routes";
import { queryClientWithoutRetries } from "../../../../../../settings-fixtures";
import { eventFixture } from "../../-components/event-fixture";
import { guestFixture } from "../../-components/schedule/guest-fixture";
import {
  EVENT_ID,
  meetingFixture,
  teams,
} from "../../-components/schedule/meeting-fixture";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

// The viewer's own zone, which is not the event's unless a test says so.
const { viewer } = vi.hoisted(() => ({
  viewer: { timeZone: "America/New_York" },
}));

vi.mock("@/lib/local-time-zone", () => ({
  localTimeZone: () => viewer.timeZone,
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const RESPONSES = `/events/${EVENT_ID}/responses`;
const NOT_FOUND = /find|found|removed|deleted/iu;
const ZONE = /Singapore/u;
const ANY_ACTIONS = /actions/iu;
const MEETING = "Sat 09/01 10:00–10:30";

// 09:00 to 10:10 on Saturday 9 January in Singapore, then 07:30 to 08:15 on Sunday, which starts
// on Saturday in UTC.
const grace = guestFixture({
  times: [
    {
      startsAt: new Date("2027-01-09T01:00:00Z"),
      endsAt: new Date("2027-01-09T02:10:00Z"),
    },
    {
      startsAt: new Date("2027-01-09T23:30:00Z"),
      endsAt: new Date("2027-01-10T00:15:00Z"),
    },
  ],
});

// Newest first: Zoe, Grace, Ada, Alan. Grace meets before Ada; Alan and Zoe wait. The API lists
// them in another order.
const graceMeeting = meetingFixture();
const adaMeeting = meetingFixture({
  endsAt: new Date("2027-01-12T06:30:00Z"),
  guests: [],
  id: "mtg_01jh0000000000000000000002",
  startsAt: new Date("2027-01-12T06:00:00Z"),
});
const metGrace: Guest = {
  ...grace,
  createdAt: new Date("2027-01-04T02:00:00Z"),
  meetingId: graceMeeting.id,
  status: "drafted",
};
const ada = guestFixture({
  createdAt: new Date("2027-01-03T02:00:00Z"),
  email: "ada@example.com",
  id: "gst_01jh0000000000000000000002",
  meetingId: adaMeeting.id,
  name: "Ada Lovelace",
  times: [
    {
      startsAt: new Date("2027-01-12T06:00:00Z"),
      endsAt: new Date("2027-01-12T06:30:00Z"),
    },
  ],
  status: "drafted",
});
const alan = guestFixture({
  createdAt: new Date("2027-01-02T02:00:00Z"),
  email: "alan@example.com",
  id: "gst_01jh0000000000000000000003",
  name: "Alan Turing",
});
const zoe = guestFixture({
  createdAt: new Date("2027-01-05T02:00:00Z"),
  email: "zoe@example.com",
  id: "gst_01jh0000000000000000000004",
  name: "Zoe Zhang",
});
const everyone = {
  guests: [zoe, ada, alan, metGrace],
  meetings: [graceMeeting, adaMeeting],
};

const answer = (
  { id, kind, label }: ReturnType<typeof studentNumber>,
  value: GuestAnswer["value"]
): GuestAnswer => ({ itemId: id, kind, label, value });

const openGuest = async ({
  event = {},
  form = [studentNumber()],
  guestId = grace.id,
  guests = [grace],
  meetings = [],
  queryClient = queryClientWithoutRetries(),
  shownTeams = teams,
  view = "",
}: {
  event?: Parameters<typeof eventFixture>[0];
  form?: ReturnType<typeof studentNumber>[];
  guestId?: string;
  guests?: Guest[];
  meetings?: Meeting[];
  queryClient?: ReturnType<typeof queryClientWithoutRetries>;
  shownTeams?: typeof teams;
  view?: string;
} = {}) => {
  const isHost = event?.role === "host";
  api("event.get").mockResolvedValue(eventFixture(event));
  api("team.list").mockResolvedValue(shownTeams);
  api("guest.list").mockResolvedValue(guests);
  // The API gives each of these to one of the roles only.
  if (isHost) {
    api("meeting.list").mockRejectedValue(
      refusal("FORBIDDEN", "[event] Only organisers can do this")
    );
  } else {
    api("meeting.list").mockResolvedValue(meetings);
  }
  api("meeting.listMine").mockResolvedValue(isHost ? meetings : []);
  api("form.get").mockResolvedValue(
    form.map((item) => ({ ...item, answerCount: 0 }))
  );

  const { router } = await openRoute({
    address: `${RESPONSES}/${guestId}${view}`,
    blank: ["/events/$eventId/responses"],
    id: "/_auth/events/$eventId/responses/$guestId/",
    path: "/events/$eventId/responses/$guestId/",
    queryClient,
    route: Route,
  });

  return { href: () => router.state.location.href };
};

const openMenu = async (name: string) => {
  // Questions have arrived too by then, so every item there will be is there.
  await section("Answers");
  fireEvent.click(await screen.findByRole("button", { name }));

  return await screen.findByRole("menu");
};

const confirmRemoval = async () => {
  const menu = await openMenu("Guest actions, Grace Hopper");
  fireEvent.click(within(menu).getByRole("menuitem", { name: "Remove guest" }));
  const dialog = await screen.findByRole("alertdialog", {
    name: "Remove 1 guest?",
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Remove guest" }));
};

const section = async (name: "Answers" | "Times") =>
  await screen.findByRole("region", { name });

const guestNavigation = async () =>
  await screen.findByRole("navigation", { name: "Guests" });

const guestLink = (
  navigation: HTMLElement,
  name: "Next guest" | "Previous guest"
) => within(navigation).getByRole("link", { name });

const expectDisabled = (link: HTMLElement) => {
  expect(link.getAttribute("aria-disabled")).toBe("true");
  expect(link.hasAttribute("href")).toBe(false);
};

// Whether each comes after the one before it.
const expectInOrder = (text: string, parts: string[]) => {
  let from = 0;

  for (const part of parts) {
    const at = text.indexOf(part, from);
    expect(at, part).toBeGreaterThanOrEqual(from);
    from = at + part.length;
  }
};

// A team by its name, whether written or as a named dot.
const namesTeam = (area: HTMLElement, name: string): boolean =>
  within(area).queryAllByText(name).length +
    within(area).queryAllByRole("img", { name }).length >
  0;

describe("a guest's response", () => {
  beforeEach(() => {
    viewer.timeZone = "America/New_York";
    resetApi();
  });

  it("is headed by who they are and where they stand", async () => {
    await openGuest();

    await screen.findByRole("heading", { name: "Grace Hopper" });
    screen.getByText("grace@example.com");
    screen.getAllByText("Unscheduled");
    // With nobody else to move to.
    expect(screen.queryByRole("navigation", { name: "Guests" })).toBeNull();
  });

  it("is headed by their email, once, when they gave no name", async () => {
    await openGuest({ guests: [{ ...grace, name: "" }] });

    await screen.findByRole("heading", { name: "grace@example.com" });
    expect(screen.getAllByText("grace@example.com")).toHaveLength(1);
  });

  it.each([
    ["the table", "", RESPONSES],
    ["the calendar", "?view=calendar", `${RESPONSES}?view=calendar`],
  ])("leads back to %s it was opened from", async (_case, view, href) => {
    await openGuest({ view });

    const back = await screen.findByRole("link", { name: "Responses" });
    expect(back.getAttribute("href")).toBe(href);
  });

  describe("moving between guests", () => {
    it.each([
      ["first", zoe, "1 of 4", null, metGrace],
      ["second", metGrace, "2 of 4", zoe, ada],
      ["third", ada, "3 of 4", metGrace, alan],
      ["last", alan, "4 of 4", ada, null],
    ])(
      "goes from the newest guest to the oldest, from the %s",
      async (_case, guest, place, previous, next) => {
        await openGuest({ ...everyone, guestId: guest.id });

        const navigation = await guestNavigation();
        expect(navigation.textContent).toContain(place);

        for (const [name, other] of [
          ["Previous guest", previous],
          ["Next guest", next],
        ] as const) {
          const link = guestLink(navigation, name);

          if (other === null) {
            expectDisabled(link);
          } else {
            expect(link.getAttribute("href")).toBe(`${RESPONSES}/${other.id}`);
          }
        }
      }
    );

    it("shows the next guest's response, never the last one's answers", async () => {
      const adaAnswers = Promise.withResolvers<GuestAnswer[]>();
      api("guest.answers").mockImplementation(
        async ({ guestId }: { guestId: string }) =>
          guestId === ada.id
            ? await adaAnswers.promise
            : [answer(studentNumber(), "Grace's answer")]
      );
      await openGuest({ ...everyone, view: "?view=calendar" });
      await screen.findByText("Grace's answer");

      const next = guestLink(await guestNavigation(), "Next guest");
      expect(next.getAttribute("href")).toBe(
        `${RESPONSES}/${ada.id}?view=calendar`
      );
      fireEvent.click(next);

      await screen.findByRole("heading", { name: "Ada Lovelace" });
      expect(
        screen.queryByRole("heading", { name: "Grace Hopper" })
      ).toBeNull();
      expect(screen.queryByText("Grace's answer")).toBeNull();
      const times = await section("Times");
      expect(times.textContent).toContain("12/01");
      expect(times.textContent).not.toContain("09/01");
      expect((await guestNavigation()).textContent).toContain("3 of 4");

      adaAnswers.resolve([answer(studentNumber(), "Ada's answer")]);
      await screen.findByText("Ada's answer");
      expect(screen.queryByText("Grace's answer")).toBeNull();
    });

    it("keeps a host to the guests on their own meetings", async () => {
      await openGuest({
        ...everyone,
        event: { role: "host" },
        guestId: ada.id,
      });

      const navigation = await guestNavigation();
      expect(navigation.textContent).toContain("2 of 2");
      expect(guestLink(navigation, "Previous guest").getAttribute("href")).toBe(
        `${RESPONSES}/${grace.id}`
      );
      expectDisabled(guestLink(navigation, "Next guest"));
    });
  });

  describe("times", () => {
    it("lists every time picked by day, in the event's own zone, named", async () => {
      await openGuest();

      const times = await section("Times");
      expectInOrder(times.textContent, [
        "09/01",
        "09:00–10:10",
        "10/01",
        "07:30–08:15",
      ]);
      expect(times.textContent).toMatch(ZONE);
    });

    it("leaves the zone out for somebody already in it", async () => {
      viewer.timeZone = "Asia/Singapore";
      await openGuest();

      const times = await section("Times");
      expectInOrder(times.textContent, [
        "09/01",
        "09:00–10:10",
        "10/01",
        "07:30–08:15",
      ]);
      expect(times.textContent).not.toMatch(ZONE);
    });

    it("starts with the meeting, its hosts and its room", async () => {
      const meeting = meetingFixture({
        format: "in_person",
        room: { id: "room_01jh0000000000000000000001", name: "Seminar Room 1" },
      });
      await openGuest({
        event: { format: "in_person" },
        guests: [{ ...grace, meetingId: meeting.id, status: "drafted" }],
        meetings: [
          // Somebody else's, which is not shown.
          meetingFixture({
            endsAt: new Date("2027-01-12T06:30:00Z"),
            guests: [],
            id: "mtg_01jh0000000000000000000009",
            startsAt: new Date("2027-01-12T06:00:00Z"),
          }),
          meeting,
        ],
      });

      const times = await section("Times");
      expectInOrder(times.textContent, ["10:00", "09:00", "07:30"]);
      expect(times.textContent).toContain("Hedy Lamarr");
      expect(times.textContent).toContain("Seminar Room 1");
      expect(times.textContent).not.toContain("12/01");
      screen.getAllByText("Scheduled");
    });

    it("names teams only when the event has any", async () => {
      await openGuest();
      expect(namesTeam(await section("Times"), "Software")).toBe(true);
    });

    it("names no teams when the event has none", async () => {
      await openGuest({
        guests: [{ ...grace, teamIds: [] }],
        shownTeams: [],
      });

      expect(namesTeam(await section("Times"), "All")).toBe(false);
    });
  });

  describe("answers", () => {
    it("follow their questions, in the form's order", async () => {
      api("guest.answers").mockResolvedValue([
        answer(studentNumber(), "A0123456X"),
        answer(motivation(), "I like\nrobots"),
        answer(diet(), ["Vegan", "Halal"]),
        answer(driver(), false),
        answer(studentNumber({ id: "itm_blank", label: "Nickname" }), null),
      ]);
      await openGuest();

      const answers = await section("Answers");
      await within(answers).findByText("A0123456X");
      expect(api("guest.answers")).toHaveBeenCalledWith({
        eventId: EVENT_ID,
        guestId: grace.id,
      });
      expectInOrder(answers.textContent, [
        "Student number",
        "A0123456X",
        "Why robotics?",
        "I like\nrobots",
        "Dietary needs",
        "Vegan, Halal",
        "Can you drive?",
        "No",
        "Nickname",
        "No answer",
      ]);
      expect((await section("Times")).textContent).not.toContain("A0123456X");
      // The form has no sections.
      expect(within(answers).queryAllByRole("heading", { level: 4 })).toEqual(
        []
      );
    });

    it("are grouped under the form's sections", async () => {
      api("guest.answers").mockResolvedValue([
        answer(studentNumber(), "A0123456X"),
        answer(motivation(), "I like robots"),
        answer(diet(), ["Vegan"]),
        answer(driver(), true),
        // Asked by a question the loaded form doesn't have.
        answer(
          studentNumber({ id: "itm_unknown", label: "Nickname" }),
          "Amazing Grace"
        ),
      ]);
      await openGuest({
        form: [
          studentNumber(),
          aboutYou(),
          motivation(),
          diet(),
          // Has no questions.
          experience(),
          logistics(),
          driver(),
        ],
      });

      const answers = await section("Answers");
      await within(answers).findByRole("heading", {
        level: 4,
        name: "About you",
      });
      expect(
        within(answers)
          .getAllByRole("heading", { level: 4 })
          .map(({ textContent }) => textContent)
      ).toEqual(["About you", "Logistics"]);
      expectInOrder(answers.textContent, [
        "Student number",
        "A0123456X",
        "About you",
        "Why robotics?",
        "I like robots",
        "Dietary needs",
        "Vegan",
        "Logistics",
        "Can you drive?",
        "Yes",
      ]);
      expectInOrder(answers.textContent, [
        "Nickname",
        "Amazing Grace",
        "About you",
      ]);
    });

    it("are asked for again, even when they were just seen", async () => {
      const queryClient = queryClientWithoutRetries();
      queryClient.setQueryData(
        orpc.guest.answers.queryKey({
          input: { eventId: EVENT_ID, guestId: grace.id },
        }),
        [answer(studentNumber(), "Old answer")]
      );
      api("guest.answers").mockResolvedValue([
        answer(studentNumber(), "New answer"),
      ]);

      await openGuest({ queryClient });

      await screen.findByText("New answer");
      expect(screen.queryByText("Old answer")).toBeNull();
    });

    it("can be asked for again when they cannot be loaded", async () => {
      api("guest.answers")
        .mockRejectedValueOnce(new TypeError("Failed to fetch"))
        .mockResolvedValue([answer(studentNumber(), "A0123456X")]);
      await openGuest();

      fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

      await screen.findByText("A0123456X");
    });

    it("are left out when the form has no questions", async () => {
      await openGuest({ form: [aboutYou()] });

      await section("Times");
      await waitFor(() => {
        expect(api("form.get")).toHaveBeenCalled();
      });
      expect(screen.queryByRole("region", { name: "Answers" })).toBeNull();
    });
  });

  describe("actions", () => {
    const shared = meetingFixture({
      guests: [grace, ada].map(({ email, id, name }) => ({
        acceptedAt: null,
        email,
        id,
        name,
      })),
    });

    it.each([
      [
        "a guest who is waiting",
        "Guest actions, Grace Hopper",
        { guests: [grace] },
        ["Schedule guest", "Remove guest"],
      ],
      [
        "a guest who has not submitted",
        "Guest actions, Grace Hopper",
        {
          guests: [{ ...grace, status: "invited" as const, submittedAt: null }],
        },
        ["Remove guest"],
      ],
      [
        "a guest with a meeting",
        `Meeting actions, ${MEETING}`,
        { guests: [metGrace], meetings: [graceMeeting] },
        ["Find a new panel", "Release Grace Hopper", "Cancel meeting"],
      ],
      [
        "a guest who shares a meeting",
        `Meeting actions, ${MEETING}`,
        {
          guests: [metGrace, { ...ada, meetingId: shared.id }],
          meetings: [shared],
        },
        ["Find a new panel", "Release Grace Hopper", "Cancel meeting"],
      ],
    ])(
      "are those of the list for %s, without answers or other guests",
      async (_case, name, page, items) => {
        await openGuest(page);
        // Any item for answers would come with the form.
        await screen.findByRole("region", { name: "Answers" });

        const menu = await openMenu(name);

        expect(
          within(menu)
            .getAllByRole("menuitem")
            .map(({ textContent }) => textContent)
        ).toEqual(items);
      }
    );

    it("lead back to the view it was opened from once the guest is removed", async () => {
      const { href } = await openGuest({
        guests: [grace, alan],
        view: "?view=calendar",
      });
      api("guest.remove").mockImplementation(() => {
        api("guest.list").mockResolvedValue([alan]);

        return Promise.resolve();
      });

      await confirmRemoval();

      await waitFor(() => {
        expect(href()).toBe(`${RESPONSES}?view=calendar`);
      });
      expect(api("guest.remove").mock.calls).toEqual([
        [{ eventId: EVENT_ID, guestId: grace.id }],
      ]);
    });

    it("stay on the guest when they could not be removed", async () => {
      vi.mocked(toast.error).mockClear();
      api("guest.remove").mockRejectedValue(
        refusal("INTERNAL_SERVER_ERROR", "[guest] Down")
      );
      const { href } = await openGuest();

      await confirmRemoval();

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalled();
      });
      expect(href()).toBe(`${RESPONSES}/${grace.id}`);
      screen.getByText("grace@example.com");
    });
  });

  it("opens for a host, from their own meetings", async () => {
    const meeting = meetingFixture();
    api("guest.answers").mockResolvedValue([
      answer(studentNumber(), "A0123456X"),
    ]);
    await openGuest({
      event: { role: "host" },
      guests: [{ ...grace, meetingId: meeting.id, status: "drafted" }],
      meetings: [meeting],
    });

    const times = await section("Times");
    expect(times.textContent).toContain("Hedy Lamarr");
    await screen.findByText("A0123456X");
    // A host's menu only ever led here.
    expect(screen.queryByRole("button", { name: ANY_ACTIONS })).toBeNull();
  });

  it("says when there is no such guest, with the way back", async () => {
    await openGuest({
      ...everyone,
      guestId: "gst_01jh0000000000000000000099",
    });

    await screen.findByText(NOT_FOUND);
    screen.getByRole("link", { name: "Responses" });
    expect(screen.queryByText("Grace Hopper")).toBeNull();
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Guests" })).toBeNull();
  });
});
