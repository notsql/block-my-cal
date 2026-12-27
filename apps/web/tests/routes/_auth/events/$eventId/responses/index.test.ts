import type { GuestAnswer } from "@bmc/models/form-item";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Guest } from "@/routes/_auth/events/$eventId/-components/schedule/guest-types";
import type { Meeting } from "@/routes/_auth/events/$eventId/-components/schedule/meeting-types";
import { Route } from "@/routes/_auth/events/$eventId/responses/index";

import { api, resetApi } from "../../../../../api-fake";
import { neverSettles } from "../../../../../cached-list";
import {
  aboutYou,
  diet,
  driver,
  motivation,
  studentNumber,
} from "../../../../../components/booking/form-fixture";
import { keepsLineBreaks } from "../../../../../components/booking/question-queries";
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
const alan = guestFixture({
  email: "alan@example.com",
  id: "gst_01jh0000000000000000000002",
  name: "",
});
const invited = guestFixture({
  email: "brian@example.com",
  id: "gst_01jh0000000000000000000005",
  name: "Brian",
  slotStarts: [],
  status: "invited",
  submittedAt: null,
  teamIds: [],
});

const seat = ({ email, id, name }: Guest) => ({
  acceptedAt: null,
  email,
  id,
  name,
});

const answer = (
  { id, kind, label }: ReturnType<typeof studentNumber>,
  value: GuestAnswer["value"]
): GuestAnswer => ({ itemId: id, kind, label, value });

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

  await openRoute({
    address: `/events/${EVENT_ID}/responses${view}`,
    blank: [],
    id: "/_auth/events/$eventId/responses/",
    path: "/events/$eventId/responses/",
    queryClient: queryClientWithoutRetries(),
    route: Route,
  });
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

  return await screen.findByRole("dialog");
};

const waitForForm = async () => {
  await waitFor(() => {
    expect(api("form.get")).toHaveBeenCalledWith({ eventId: EVENT_ID });
  });
};

describe("answers in Responses", () => {
  beforeEach(() => {
    resetApi();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("lists every question with what the guest answered", async () => {
    api("guest.answers").mockResolvedValue([
      answer(studentNumber(), "A0123456X"),
      answer(motivation(), "I like\nrobots"),
      answer(diet(), ["Vegan", "Halal"]),
      answer(driver(), false),
      answer(driver({ id: "itm_yes", label: "Over 18?" }), true),
      answer(studentNumber({ id: "itm_blank", label: "Nickname" }), null),
    ]);
    await openResponses();
    await openMenu("Guest actions, Grace Hopper");
    await screen.findByRole("menuitem", { name: VIEW_ANSWERS });
    expect(api("guest.answers")).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("menuitem", { name: VIEW_ANSWERS }));

    const dialog = await screen.findByRole("dialog", { name: "Grace Hopper" });
    within(dialog).getByText("grace@example.com");
    await within(dialog).findByText("Student number");
    expect(api("guest.answers").mock.calls).toEqual([
      [{ eventId: EVENT_ID, guestId: grace.id }],
    ]);

    // Each answer follows its question, in the form's order.
    let from = 0;
    for (const part of [
      "Student number",
      "A0123456X",
      "Why robotics?",
      "I like\nrobots",
      "Dietary needs",
      "Vegan, Halal",
      "Can you drive?",
      "No",
      "Over 18?",
      "Yes",
      "Nickname",
      "No answer",
    ]) {
      const at = dialog.textContent.indexOf(part, from);
      expect(at, part).toBeGreaterThanOrEqual(from);
      from = at + part.length;
    }
    // The innermost element with the text is the one whose styles count.
    const lines = [...dialog.querySelectorAll<HTMLElement>("*")].findLast(
      ({ textContent }) => textContent === "I like\nrobots"
    ) as HTMLElement;
    expect(keepsLineBreaks(lines)).toBe(true);
  });

  it("titles a nameless guest's answers with their email", async () => {
    await openResponses({ guests: [alan] });

    await viewAnswers("Guest actions, alan@example.com");

    await screen.findByRole("dialog", { name: "alan@example.com" });
  });

  it("shows a skeleton while the answers load", async () => {
    api("guest.answers").mockImplementation(neverSettles);
    await openResponses();

    const dialog = await viewAnswers("Guest actions, Grace Hopper");

    expect(dialog.querySelector("[data-slot=skeleton]")).not.toBeNull();
  });

  it("offers another try when the answers cannot be loaded", async () => {
    api("guest.answers")
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue([answer(studentNumber(), "A0123456X")]);
    await openResponses();

    const dialog = await viewAnswers("Guest actions, Grace Hopper");
    fireEvent.click(
      await within(dialog).findByRole("button", { name: "Try again" })
    );

    await within(dialog).findByText("A0123456X");
  });

  it("is offered beside the guest's other actions on a phone", async () => {
    stubPhone();
    await openResponses();

    const dialog = await viewAnswers("Guest actions, Grace Hopper");

    within(dialog).getByText("grace@example.com");
  });

  describe.each(["wide", "phone"])("on a %s screen", (size) => {
    beforeEach(() => {
      if (size === "phone") {
        stubPhone();
      }
    });

    it("is offered on a meeting's menu", async () => {
      await openResponses({
        guests: [
          { ...grace, meetingId: meetingFixture().id, status: "drafted" },
        ],
        meetings: [meetingFixture()],
      });

      await viewAnswers(`Meeting actions, ${MEETING}`);

      await screen.findByRole("dialog", { name: "Grace Hopper" });
    });

    it("is all that a host's menu has", async () => {
      await openResponses({
        guests: [
          { ...grace, meetingId: meetingFixture().id, status: "drafted" },
        ],
        meetings: [meetingFixture()],
        role: "host",
      });

      const menu = await openMenu(ANY_ACTIONS);
      expect(itemsIn(menu)).toEqual([VIEW_ANSWERS]);
      fireEvent.click(within(menu).getByRole("menuitem"));

      await screen.findByRole("dialog", { name: "Grace Hopper" });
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

  it("names one guest's answers simply in the calendar", async () => {
    await openResponses({
      guests: [{ ...grace, meetingId: meetingFixture().id, status: "drafted" }],
      meetings: [meetingFixture()],
      view: "?view=calendar",
    });
    fireEvent.click(
      await screen.findByRole("button", { name: `Grace Hopper, ${MEETING}` })
    );

    await viewAnswers(`Meeting actions, ${MEETING}`);

    await screen.findByRole("dialog", { name: "Grace Hopper" });
  });

  it.each([
    ["table", ""],
    ["calendar", "?view=calendar"],
  ])("offers each of a group's answers in the %s", async (view, search) => {
    const ada = guestFixture({
      email: "ada@example.com",
      id: "gst_01jh0000000000000000000003",
      name: "Ada Lovelace",
    });
    const group = [grace, ada];
    const meeting = meetingFixture({ guests: group.map(seat) });
    await openResponses({
      guests: group.map((guest) => ({
        ...guest,
        meetingId: meeting.id,
        status: "drafted" as const,
      })),
      meetings: [meeting],
      view: search,
    });
    if (view === "calendar") {
      fireEvent.click(
        await screen.findByRole("button", {
          name: `Grace Hopper, Ada Lovelace, ${MEETING}`,
        })
      );
    }
    const [trigger] = await screen.findAllByRole("button", {
      name: `Meeting actions, ${MEETING}`,
    });

    fireEvent.click(trigger as HTMLElement);
    await screen.findByRole("menuitem", {
      name: "View Grace Hopper's answers",
    });
    expect(screen.queryByRole("menuitem", { name: VIEW_ANSWERS })).toBeNull();
    fireEvent.click(
      screen.getByRole("menuitem", { name: "View Ada Lovelace's answers" })
    );

    await screen.findByRole("dialog", { name: "Ada Lovelace" });
    expect(api("guest.answers")).toHaveBeenCalledWith({
      eventId: EVENT_ID,
      guestId: ada.id,
    });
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
