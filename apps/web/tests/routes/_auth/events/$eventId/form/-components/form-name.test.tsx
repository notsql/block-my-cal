import type { EventSettings } from "@bmc/models/event";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { orpc } from "@/utils/orpc";

import { api, refusal, resetApi } from "../../../../../../api-fake";
import {
  aboutYou,
  driver,
  studentNumber,
} from "../../../../../../components/booking/form-fixture";
import { follows } from "../../../../../../components/booking/question-queries";
import {
  block,
  button,
  clickAway,
  DETAILS,
  EDIT_NAME,
  EVENT_ID,
  editor,
  enter,
  expectNothingSent,
  field,
  holdSave,
  openForm,
  press,
  sentSettings,
  settle,
  tabTo,
  textIn,
  type,
  view,
  waitForFocus,
} from "./form-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const FIELD = "Event name";
const NAME = "Robotics Society Recruitment";
const CHANGED = "Robotics Society Interviews";
const SAVES = "Saves when you click away";
const EMPTY = "Give your event a name";
const TOO_LONG = "Keep the name under 200 characters";
const UNSAVED = "Leave without saving?";
const FORM_PATH = `/events/${EVENT_ID}/form`;
const SETTINGS_PATH = `/events/${EVENT_ID}/settings`;
const FORM = [view(studentNumber()), view(driver()), view(aboutYou())];

// What the event's settings are, as `event.update` takes them.
const SETTINGS: Omit<EventSettings, "bulkDeadline" | "name"> = {
  access: "invite_only",
  allowLateChanges: false,
  allowedEmails: ["@example.com"],
  autoReassign: true,
  changeScope: "times_only",
  endTime: "17:00",
  endsOn: "2027-01-23",
  format: "hybrid",
  groupCap: 3,
  hostsPerTeam: 2,
  maxTeams: 2,
  mode: "bulk",
  requireRoom: true,
  slotMinutes: 45,
  startTime: "09:00",
  startsOn: "2027-01-09",
  thankYouMessage: "See you there.",
  timeZone: "Asia/Singapore",
  verifyEmail: true,
};

const openChanged = async (
  text = CHANGED,
  event: Parameters<typeof openForm>[1] = {}
) => {
  const page = await openForm(FORM, event);
  press(EDIT_NAME);
  type(FIELD, text);

  return page;
};

const queryField = () => screen.queryByRole("textbox", { name: FIELD });

const waitForClosed = async () => {
  await screen.findByRole("button", { name: EDIT_NAME });
  expect(queryField()).toBeNull();
};

const findTitle = async (name: string) =>
  await screen.findByRole("heading", { level: 3, name });

const pressEscape = () =>
  fireEvent.keyDown(field(FIELD), { code: "Escape", key: "Escape" });

describe("the event's name on the Form tab", () => {
  beforeEach(() => {
    resetApi();
  });

  it.each(["organiser", "host"] as const)(
    "opens in its place, ready to type, for the %s",
    async (role) => {
      await openForm(FORM, { role });

      press(EDIT_NAME);

      await waitForFocus(() => field(FIELD));
      expect(within(editor()).getAllByRole("textbox")).toEqual([field(FIELD)]);
      expect(field(FIELD).tagName).toBe("INPUT");
      expect(field(FIELD)).toHaveProperty("value", NAME);
      expect(follows(field(FIELD), button("Add event description"))).toBe(true);
      expect(follows(field(FIELD), block(DETAILS))).toBe(true);
      screen.getByText(SAVES);
      button("Cancel");
      expect(screen.queryByRole("heading", { name: NAME })).toBeNull();
      expect(screen.queryByRole("button", { name: EDIT_NAME })).toBeNull();
      expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    }
  );

  describe("saving", () => {
    it("sends the event's settings as they are, apart from the name", async () => {
      await openChanged(CHANGED, {
        ...SETTINGS,
        bulkDeadline: new Date("2027-01-20T10:00:00Z"),
      });

      clickAway();

      await findTitle(CHANGED);
      expect(sentSettings()).toEqual([
        {
          ...SETTINGS,
          // In the event's own time zone.
          bulkDeadline: "2027-01-20T18:00",
          eventId: EVENT_ID,
          name: CHANGED,
        },
      ]);
    });

    it("happens on a click away, leaving focus alone", async () => {
      const { name } = await openChanged();

      clickAway();

      await waitForClosed();
      await findTitle(CHANGED);
      await waitFor(() => {
        expect(screen.getByRole("status").textContent).toBe("Saved");
      });
      expect(name()).toBe(CHANGED);
      expect(document.activeElement).toBe(document.body);
      expect(api("event.update")).toHaveBeenCalledOnce();
    });

    it("happens on Enter, back to its button", async () => {
      const { name } = await openChanged();

      enter(FIELD);

      await waitForClosed();
      await findTitle(CHANGED);
      await waitForFocus(() => button(EDIT_NAME));
      expect(name()).toBe(CHANGED);
      expect(api("event.update")).toHaveBeenCalledOnce();

      press(EDIT_NAME);
      expect(field(FIELD)).toHaveProperty("value", CHANGED);
    });

    it("happens when Tab leaves the editor, not within it", async () => {
      await openChanged();

      tabTo(button("Cancel"));
      await settle();
      expect(queryField()).not.toBeNull();
      expectNothingSent();

      tabTo(button("Edit Student number"));

      await waitForClosed();
      await findTitle(CHANGED);
      expect(document.activeElement).toBe(button("Edit Student number"));
      expect(api("event.update")).toHaveBeenCalledOnce();
    });

    it("says so meanwhile, and sends one request", async () => {
      await openChanged();
      const letThrough = holdSave("event.update");

      clickAway();

      await screen.findByText("Saving…");
      expect(screen.queryByText(SAVES)).toBeNull();
      clickAway();
      enter(FIELD);
      await settle();
      letThrough();
      await waitForClosed();
      expect(api("event.update")).toHaveBeenCalledOnce();
    });

    it.each([
      ["a click away", clickAway],
      ["Enter", () => enter(FIELD)],
    ])("sends nothing when unchanged (%s)", async (_case, leave) => {
      await openChanged(NAME);

      leave();

      await waitForClosed();
      await findTitle(NAME);
      expect(screen.getByRole("status").textContent).not.toBe("Saved");
      expectNothingSent();
    });

    it("reaches the event's bar and the list of events", async () => {
      const { name, queryClient } = await openChanged();
      const event = orpc.event.get.queryOptions({
        input: { eventId: EVENT_ID },
      });
      api("event.list").mockImplementation(() =>
        Promise.resolve([{ id: EVENT_ID, name: name() }])
      );
      // Only asks again once told that the list is out of date.
      const openList = async () =>
        await queryClient.fetchQuery({
          ...orpc.event.list.queryOptions(),
          staleTime: Number.POSITIVE_INFINITY,
        });
      expect(await openList()).toMatchObject([{ name: NAME }]);

      clickAway();

      await findTitle(CHANGED);
      // The bar draws the event from here.
      expect(queryClient.getQueryData(event.queryKey)?.name).toBe(CHANGED);
      expect(await openList()).toMatchObject([{ name: CHANGED }]);
    });
  });

  it.each([
    ["Escape", pressEscape],
    ["Cancel", () => press("Cancel")],
  ])("closes unsaved on %s, back to its button", async (_key, leave) => {
    const { name } = await openChanged();

    leave();

    await waitForClosed();
    await findTitle(NAME);
    await waitForFocus(() => button(EDIT_NAME));
    await settle();
    expect(name()).toBe(NAME);
    expectNothingSent();

    press(EDIT_NAME);
    expect(field(FIELD)).toHaveProperty("value", NAME);
  });

  describe("with a problem", () => {
    it.each([
      ["empty", "", EMPTY],
      ["only spaces", "  ", EMPTY],
      ["too long", "a".repeat(201), TOO_LONG],
    ])("stays open when %s, sending nothing", async (_case, text, problem) => {
      await openChanged(text);

      clickAway();

      await screen.findByText(problem);
      await waitForFocus(() => field(FIELD));
      expect(field(FIELD)).toHaveProperty("value", text);
      expect(field(FIELD).getAttribute("aria-invalid")).toBe("true");
      expectNothingSent();

      type(FIELD, "a".repeat(200));
      clickAway();
      await waitForClosed();
      await findTitle("a".repeat(200));
    });

    it.each([
      [
        "the reason",
        refusal("NOT_FOUND", "[event] Event not found"),
        "Event not found",
      ],
      [
        "what to do when the connection drops",
        new TypeError("Failed to fetch"),
        "We couldn't save this. Check your connection and try again.",
      ],
    ])(
      "keeps the name typed when a save fails, with %s",
      async (_case, error, alert) => {
        const { name } = await openChanged();
        api("event.update").mockRejectedValueOnce(error);

        clickAway();

        await screen.findByText(alert);
        expect(field(FIELD)).toHaveProperty("value", CHANGED);
        expect(screen.getByRole("status").textContent).not.toBe("Saved");
        expect(name()).toBe(NAME);

        clickAway();
        await waitForClosed();
        expect(name()).toBe(CHANGED);
        expect(api("event.update")).toHaveBeenCalledTimes(2);
      }
    );
  });

  describe("moving between it and the other editors", () => {
    it.each([
      ["Edit event description", "Event description", "Welcome!", "Welcome!"],
      ["Add event description", "Event description", "", ""],
      ["Edit Can you drive?", "Question", "Can you drive?", ""],
      ["Edit About you", "Section title", "About you", ""],
      ["Add question to Your details", "Question", "", ""],
      ["Add section", "Section title", "", ""],
    ])(
      "saves it, then opens the one chosen (%s)",
      async (other, input, value, formMessage) => {
        const { name } = await openChanged(CHANGED, { formMessage });

        press(other);

        await waitForFocus(() => field(input));
        expect(textIn(input)).toBe(value);
        await waitForClosed();
        await findTitle(CHANGED);
        expect(name()).toBe(CHANGED);
        expect(api("event.update")).toHaveBeenCalledOnce();
      }
    );

    it.each([
      [
        "Edit event description",
        "Event description",
        "form.setMessage",
        "Welcome!",
      ],
      ["Add event description", "Event description", "form.setMessage", ""],
      ["Edit Student number", "Question", "form.update", ""],
      ["Edit About you", "Section title", "form.update", ""],
      ["Add question to About you", "Question", "form.create", ""],
      ["Add section", "Section title", "form.create", ""],
    ])(
      "saves what was open before opening it (%s)",
      async (first, input, procedure, formMessage) => {
        await openForm(FORM, { formMessage });
        press(first);
        type(input, "Shoe size");

        press(EDIT_NAME);

        await waitForFocus(() => field(FIELD));
        expect(field(FIELD)).toHaveProperty("value", NAME);
        expect(screen.queryByRole("textbox", { name: input })).toBeNull();
        expect(api(procedure)).toHaveBeenCalledOnce();
        expect(api("event.update")).not.toHaveBeenCalled();
      }
    );

    it("just switches when it is unchanged", async () => {
      await openChanged(NAME);

      press("Edit Can you drive?");

      await waitForFocus(() => field("Question"));
      await waitForClosed();
      expectNothingSent();
    });

    it("stays at a question with a problem", async () => {
      await openForm(FORM);
      press("Edit Student number");
      type("Question", " ");

      press(EDIT_NAME);

      await screen.findByText("Enter a question or title");
      await waitForFocus(() => field("Question"));
      expect(queryField()).toBeNull();
      expectNothingSent();
    });

    it("stays at the name when it is empty, and forgets the choice", async () => {
      await openChanged("");

      press("Edit Can you drive?");

      await screen.findByText(EMPTY);
      await waitForFocus(() => field(FIELD));
      button("Edit Can you drive?");
      expectNothingSent();

      type(FIELD, CHANGED);
      clickAway();
      await waitForClosed();
      expect(screen.queryByRole("textbox", { name: "Question" })).toBeNull();
    });
  });

  describe("leaving the page", () => {
    const leaveWith = async (text: string) => {
      const { name, router } = await openChanged(text);
      act(() => {
        router.history.push(SETTINGS_PATH);
      });

      return { name, path: () => router.state.location.pathname };
    };

    it("saves first, then goes", async () => {
      const { name, router } = await openChanged();
      const path = () => router.state.location.pathname;
      const letThrough = holdSave("event.update");

      act(() => {
        router.history.push(SETTINGS_PATH);
      });

      await waitFor(() => {
        expect(api("event.update")).toHaveBeenCalledOnce();
      });
      expect(path()).toBe(FORM_PATH);
      letThrough();
      await waitFor(() => {
        expect(path()).toBe(SETTINGS_PATH);
      });
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(name()).toBe(CHANGED);
      expect(api("event.update")).toHaveBeenCalledOnce();
    });

    it("goes straight away when it is unchanged", async () => {
      const { path } = await leaveWith(NAME);

      await waitFor(() => {
        expect(path()).toBe(SETTINGS_PATH);
      });
      expectNothingSent();
    });

    it("asks when it is empty", async () => {
      const { path } = await leaveWith("");

      await screen.findByRole("alertdialog", { name: UNSAVED });
      press("Keep editing");

      await waitFor(() => {
        expect(screen.queryByRole("alertdialog")).toBeNull();
      });
      expect(path()).toBe(FORM_PATH);
      screen.getByText(EMPTY);
      expectNothingSent();
    });
  });
});
