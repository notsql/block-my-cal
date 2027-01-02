import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Guest } from "@/routes/_auth/events/$eventId/-components/schedule/guest-types";
import type { Meeting } from "@/routes/_auth/events/$eventId/-components/schedule/meeting-types";
import { Route } from "@/routes/_auth/events/$eventId/responses/index";

import { api, resetApi } from "../../../../../api-fake";
import {
  aboutYou,
  motivation,
  studentNumber,
} from "../../../../../components/booking/form-fixture";
import { openRoute } from "../../../../../open-routes";
import { queryClientWithoutRetries } from "../../../../../settings-fixtures";
import { stubPhone } from "../../../../../stub-phone";
import { eventFixture } from "../-components/event-fixture";
import { guestFixture } from "../-components/schedule/guest-fixture";
import {
  EVENT_ID,
  meetingFixture,
  teams,
} from "../-components/schedule/meeting-fixture";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../api-fake")).apiFake
);

const VIEW_ANSWERS = "View answers";
const ANY_ANSWERS = /^View .*answers$/u;
const ANY_ACTIONS = /(?:Guest|Meeting) actions/u;
const MEETING = "Sat 09/01 10:00–10:30";

const QUESTIONS = [studentNumber(), aboutYou(), motivation()];

const grace = guestFixture();
const invited = guestFixture({
  email: "brian@example.com",
  id: "gst_01jh0000000000000000000005",
  name: "Brian",
  times: [],
  status: "invited",
  submittedAt: null,
  teamIds: [],
});

const ada = guestFixture({
  email: "ada@example.com",
  id: "gst_01jh0000000000000000000003",
  name: "Ada Lovelace",
});

const seat = ({ email, id, name }: Guest) => ({
  acceptedAt: null,
  email,
  id,
  name,
});

// Grace and Ada on one meeting.
const sharedMeeting = meetingFixture({ guests: [grace, ada].map(seat) });
const shared = {
  guests: [grace, ada].map((guest) => ({
    ...guest,
    meetingId: sharedMeeting.id,
    status: "drafted" as const,
  })),
  meetings: [sharedMeeting],
};

const RESPONSES = `/events/${EVENT_ID}/responses`;
const pageOf = ({ id }: Guest) => `${RESPONSES}/${id}`;

const openResponses = async ({
  form = QUESTIONS,
  guests = [grace],
  meetings = [],
  role = "organiser",
  view = "",
}: {
  form?: typeof QUESTIONS;
  guests?: Guest[];
  meetings?: Meeting[];
  role?: "host" | "organiser";
  view?: string;
} = {}) => {
  api("event.get").mockResolvedValue(eventFixture({ role }));
  api("team.list").mockResolvedValue(teams);
  api("guest.list").mockResolvedValue(guests);
  api("meeting.list").mockResolvedValue(meetings);
  api("meeting.listMine").mockResolvedValue(meetings);
  api("form.get").mockResolvedValue(
    form.map((item) => ({ ...item, answerCount: 0 }))
  );

  const { router } = await openRoute({
    address: `${RESPONSES}${view}`,
    // Each guest's own page.
    blank: ["/events/$eventId/responses/$guestId"],
    id: "/_auth/events/$eventId/responses/",
    path: "/events/$eventId/responses/",
    queryClient: queryClientWithoutRetries(),
    route: Route,
  });

  return {
    path: () => router.state.location.pathname,
    search: () => router.state.location.searchStr,
  };
};

type Responses = Awaited<ReturnType<typeof openResponses>>;

const expectPageOf = async ({ path }: Responses, guest: Guest) => {
  await waitFor(() => {
    expect(path()).toBe(pageOf(guest));
  });
};

// Once everything already under way has finished.
const expectStillOnResponses = async ({ path }: Responses) => {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve);
    });
  });
  expect(path()).toBe(RESPONSES);
};

const openMenu = async (name: RegExp | string) => {
  fireEvent.click(await screen.findByRole("button", { name }));

  return await screen.findByRole("menu");
};

const itemsIn = (menu: HTMLElement) =>
  within(menu)
    .getAllByRole("menuitem")
    .map(({ textContent }) => textContent);

// The form can arrive after the menu opens, so the item is waited for.
const viewAnswers = async (menuName: RegExp | string, item = VIEW_ANSWERS) => {
  await openMenu(menuName);
  fireEvent.click(await screen.findByRole("menuitem", { name: item }));
};

const waitForForm = async () => {
  await waitFor(() => {
    expect(api("form.get")).toHaveBeenCalledWith({ eventId: EVENT_ID });
  });
};

describe("viewing answers from Responses", () => {
  beforeEach(() => {
    resetApi();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe.each(["wide", "phone"])("on a %s screen", (size) => {
    beforeEach(() => {
      if (size === "phone") {
        stubPhone();
      }
    });

    it("opens from the menu of a guest with no meeting", async () => {
      const page = await openResponses();

      await viewAnswers("Guest actions, Grace Hopper");

      await expectPageOf(page, grace);
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("is offered on a meeting's menu", async () => {
      const page = await openResponses({
        guests: [
          { ...grace, meetingId: meetingFixture().id, status: "drafted" },
        ],
        meetings: [meetingFixture()],
      });

      await viewAnswers(`Meeting actions, ${MEETING}`);

      await expectPageOf(page, grace);
    });

    it.each([grace, ada])(
      "is offered with release for only the row's guest on a shared meeting, $name",
      async (guest) => {
        api("meeting.release").mockResolvedValue(undefined);
        await openResponses(shared);
        const link = await screen.findByRole("link", { name: guest.name });
        const row = link.closest<HTMLElement>("tr, [role=listitem]");
        if (row === null) {
          throw new Error("The guest is in no row");
        }

        fireEvent.click(
          within(row).getByRole("button", {
            name: `Meeting actions, ${MEETING}`,
          })
        );
        const menu = await screen.findByRole("menu");
        await within(menu).findAllByRole("menuitem", { name: ANY_ANSWERS });
        expect(itemsIn(menu)).toEqual([
          ...(size === "phone" ? ["Select guest"] : []),
          VIEW_ANSWERS,
          "Find a new panel",
          `Release ${guest.name}`,
          "Cancel meeting",
        ]);
        expect(
          within(menu)
            .getByRole("menuitem", { name: VIEW_ANSWERS })
            .getAttribute("href")
        ).toBe(pageOf(guest));

        fireEvent.click(
          within(menu).getByRole("menuitem", { name: `Release ${guest.name}` })
        );
        const dialog = await screen.findByRole("alertdialog");
        fireEvent.click(
          within(dialog).getByRole("button", { name: "Release guest" })
        );

        await waitFor(() => {
          expect(api("meeting.release").mock.calls).toEqual([
            [
              {
                eventId: EVENT_ID,
                guestId: guest.id,
                meetingId: sharedMeeting.id,
              },
            ],
          ]);
        });
      }
    );

    it("is all that a host's menu has", async () => {
      const page = await openResponses({
        guests: [
          { ...grace, meetingId: meetingFixture().id, status: "drafted" },
        ],
        meetings: [meetingFixture()],
        role: "host",
      });

      const menu = await openMenu(ANY_ACTIONS);
      expect(itemsIn(menu)).toEqual([VIEW_ANSWERS]);
      fireEvent.click(within(menu).getByRole("menuitem"));

      await expectPageOf(page, grace);
    });

    it("is not offered for a guest who has not submitted", async () => {
      await openResponses({ guests: [grace, invited] });
      await waitForForm();

      // The other guest's item shows that the form has arrived.
      const theirs = await openMenu("Guest actions, Grace Hopper");
      await screen.findByRole("menuitem", { name: VIEW_ANSWERS });
      fireEvent.keyDown(theirs, { key: "Escape" });
      await waitFor(() => {
        expect(screen.queryByRole("menu")).toBeNull();
      });
      const menu = await openMenu("Guest actions, Brian");

      expect(
        within(menu).queryByRole("menuitem", { name: ANY_ANSWERS })
      ).toBeNull();
    });
  });

  it("names one guest's answers simply in the calendar, and keeps the view", async () => {
    const page = await openResponses({
      guests: [{ ...grace, meetingId: meetingFixture().id, status: "drafted" }],
      meetings: [meetingFixture()],
      view: "?view=calendar",
    });
    fireEvent.click(
      await screen.findByRole("button", { name: `Grace Hopper, ${MEETING}` })
    );

    await viewAnswers(`Meeting actions, ${MEETING}`);

    await expectPageOf(page, grace);
    expect(page.search()).toBe("?view=calendar");
  });

  it("offers every guest of a shared meeting in the calendar", async () => {
    const page = await openResponses({ ...shared, view: "?view=calendar" });
    fireEvent.click(
      await screen.findByRole("button", {
        name: `Grace Hopper, Ada Lovelace, ${MEETING}`,
      })
    );

    const menu = await openMenu(`Meeting actions, ${MEETING}`);
    const answers = await within(menu).findByRole("menuitem", {
      name: "View Ada Lovelace's answers",
    });
    expect(itemsIn(menu)).toEqual([
      "View Grace Hopper's answers",
      "View Ada Lovelace's answers",
      "Find a new panel",
      "Release Grace Hopper",
      "Release Ada Lovelace",
      "Cancel meeting",
    ]);
    fireEvent.click(answers);

    await expectPageOf(page, ada);
  });

  it("changes no menu when the form has no questions", async () => {
    await openResponses({ form: [aboutYou()] });
    await waitForForm();

    const menu = await openMenu("Guest actions, Grace Hopper");

    expect(itemsIn(menu)).toEqual(["Schedule guest", "Remove guest"]);
  });

  it("gives hosts no menu when the form has no questions", async () => {
    await openResponses({
      form: [],
      guests: [{ ...grace, meetingId: meetingFixture().id, status: "drafted" }],
      meetings: [meetingFixture()],
      role: "host",
    });
    await waitForForm();

    await screen.findByText("Grace Hopper");
    expect(screen.queryByRole("button", { name: ANY_ACTIONS })).toBeNull();
  });
});

describe("opening a guest from Responses", () => {
  const meeting = meetingFixture();
  const booked = {
    guests: [{ ...grace, meetingId: meeting.id, status: "drafted" as const }],
    meetings: [meeting],
  };

  beforeEach(() => {
    resetApi();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  // The row or item of the only guest.
  const row = async (): Promise<HTMLElement> => {
    const name = await screen.findByText("Grace Hopper");
    const found = name.closest<HTMLElement>("tr, [role=listitem]");

    if (found === null) {
      throw new Error("The guest is in no row");
    }

    return found;
  };

  const pressPicked = async () => {
    fireEvent.click(within(await row()).getByText("2 times picked"));
  };

  describe.each(["wide", "phone"])("on a %s screen", (size) => {
    beforeEach(() => {
      if (size === "phone") {
        stubPhone();
      }
    });

    it("goes to their page from anywhere on their row", async () => {
      const page = await openResponses();

      await pressPicked();

      await expectPageOf(page, grace);
    });

    it.each(["organiser", "host"] as const)(
      "goes there from a row with a meeting too, for the %s",
      async (role) => {
        const page = await openResponses({ ...booked, role });

        fireEvent.click(within(await row()).getByText("Scheduled"));

        await expectPageOf(page, grace);
      }
    );

    it("goes there from their name, which is a link", async () => {
      const page = await openResponses();
      const link = await screen.findByRole("link", { name: "Grace Hopper" });
      expect(link.getAttribute("href")).toBe(pageOf(grace));

      fireEvent.click(link);

      await expectPageOf(page, grace);
    });

    it("goes nowhere when text on the row is being selected", async () => {
      const page = await openResponses();
      const text = within(await row()).getByText("grace@example.com");
      window.getSelection()?.selectAllChildren(text);

      fireEvent.click(text);

      await expectStillOnResponses(page);
      window.getSelection()?.removeAllRanges();
      fireEvent.click(text);
      await expectPageOf(page, grace);
    });

    it("goes nowhere from the row's menu, or a dialog it opens", async () => {
      const page = await openResponses();
      const menu = await openMenu("Guest actions, Grace Hopper");
      await expectStillOnResponses(page);

      fireEvent.click(
        within(menu).getByRole("menuitem", { name: "Remove guest" })
      );
      const dialog = await screen.findByRole("alertdialog");
      fireEvent.click(within(dialog).getByRole("heading"));
      await expectStillOnResponses(page);
      const [first] = within(dialog).getAllByRole("button");
      fireEvent.click(first as HTMLElement);
      await expectStillOnResponses(page);

      await pressPicked();
      await expectPageOf(page, grace);
    });

    it("goes nowhere from the meeting's time and the picker it opens", async () => {
      api("meetingEdit.times").mockResolvedValue([meeting.startsAt]);
      const page = await openResponses(booked);

      fireEvent.click(
        await screen.findByRole("button", { name: `When, ${MEETING}` })
      );
      const override = await screen.findByRole("switch", {
        name: "Manual override",
      });
      fireEvent.click(override);
      fireEvent.click(screen.getByText("Manual override"));
      await expectStillOnResponses(page);
    });
  });

  it("goes nowhere when the guest is ticked", async () => {
    const page = await openResponses();

    fireEvent.click(
      await screen.findByRole("checkbox", { name: "Select Grace Hopper" })
    );

    await expectStillOnResponses(page);
    screen.getByRole("checkbox", {
      checked: true,
      name: "Select Grace Hopper",
    });
    await pressPicked();
    await expectPageOf(page, grace);
  });

  it("only selects the guest on a phone while selecting", async () => {
    stubPhone();
    const page = await openResponses();
    fireEvent.click(await screen.findByRole("button", { name: "Select" }));

    fireEvent.click(
      await screen.findByRole("checkbox", { name: "Select Grace Hopper" })
    );
    await screen.findByRole("checkbox", {
      checked: true,
      name: "Select Grace Hopper",
    });
    expect(screen.queryByRole("link", { name: "Grace Hopper" })).toBeNull();
    await expectStillOnResponses(page);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await screen.findByRole("button", { name: "Select" });
    await pressPicked();
    await expectPageOf(page, grace);
  });
});
