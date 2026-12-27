import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FormBuilder } from "@/routes/_auth/events/$eventId/form/-components/form-builder";
import { orpc } from "@/utils/orpc";

import { api, refusal, resetApi } from "../../../../../../api-fake";
import {
  aboutYou,
  driver,
  studentNumber,
} from "../../../../../../components/booking/form-fixture";
import { renderWithPreferences } from "../../../../../../render-with-preferences";
import { eventFixture } from "../../-components/event-fixture";
import { handles, stubFinePointer } from "./drag";
import type { Fact } from "./facts";
import {
  DATES,
  DEADLINE,
  EVENT,
  FACTS,
  FORMAT,
  factItems,
  facts,
  firstControl,
  LENGTH,
  SETTINGS,
  SHOWN,
  shownAfter,
  TIME_ZONE,
  waitForFacts,
  waitForFocusIn,
} from "./facts";
import {
  button,
  clickAway,
  EDIT_NAME,
  EVENT_ID,
  editor,
  expectNothingSent,
  field,
  holdSave,
  openForm,
  press,
  sentSettings as sent,
  settle,
  tabTo,
  type,
  view,
  waitForClosedEditor,
  waitForFocus,
} from "./form-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const FORM = [view(studentNumber()), view(driver()), view(aboutYou())];
const CHANGED_NAME = "Robotics Society Interviews";
const SETTINGS_PATH = `/events/${EVENT_ID}/settings`;

const openFact = async (
  { edit }: Fact,
  event: Parameters<typeof openForm>[1] = {}
) => {
  const page = await openForm(FORM, { ...EVENT, ...event });
  press(edit);

  return page;
};

const openChanged = async (
  fact: Fact,
  event?: Parameters<typeof openForm>[1]
) => {
  const page = await openFact(fact, event);
  await fact.change();

  return page;
};

const waitForSaved = async (fact: Fact) => {
  await waitForClosedEditor();
  await waitForFacts(shownAfter(fact));
};

describe("the event's facts on the Form tab", () => {
  beforeEach(() => {
    resetApi();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(FACTS)(
    "offers a button on each line (%s)",
    async (edit, { index }) => {
      await openForm(FORM, EVENT);

      expect(facts()).toEqual(SHOWN);
      expect(factItems()[index]?.contains(button(edit))).toBe(true);
    }
  );

  it.each([
    ["there is none in immediate mode", { mode: "immediate" }],
    ["there is none in bulk mode", { mode: "bulk" }],
  ] as const)("leaves the deadline out when %s", async (_case, event) => {
    await openForm(FORM, { ...EVENT, ...event, bulkDeadline: null });

    expect(facts()).toEqual(SHOWN.slice(0, 4));
    button("Edit time zone");
    expect(screen.queryByRole("button", { name: "Edit deadline" })).toBeNull();
  });

  it("lists the deadline whichever way meetings are drafted", async () => {
    await openForm(FORM, { ...EVENT, mode: "immediate" });

    expect(facts()).toEqual(SHOWN);
    button("Edit deadline");
  });

  it("words them as guests see them, whatever the person's own format", async () => {
    renderWithPreferences(
      <FormBuilder event={eventFixture(EVENT)} items={FORM} />,
      { dateFormat: "mdy", timeFormat: "12h" }
    );
    await screen.findByRole("button", { name: "Edit dates" });

    expect(facts()).toEqual(SHOWN);
  });

  it.each(FACTS)(
    "opens in place of its own line, at its field (%s)",
    async (edit, fact) => {
      await openFact(fact);

      await waitForFocusIn(fact.field);
      const items = factItems();
      expect(items).toHaveLength(SHOWN.length);
      expect(items[fact.index]?.contains(editor())).toBe(true);
      expect(editor().contains(fact.field())).toBe(true);
      expect(facts().toSpliced(fact.index, 1)).toEqual(
        SHOWN.toSpliced(fact.index, 1)
      );
      expect(screen.queryByRole("button", { name: edit })).toBeNull();
      expect(document.querySelectorAll("form")).toHaveLength(1);
      screen.getByText("Saves when you click away");
      button("Cancel");
      // Neither the calendar nor a list opens by itself.
      expect(screen.queryByRole("grid")).toBeNull();
      expect(screen.queryByRole("listbox")).toBeNull();
    }
  );

  it("stops questions being dragged while one is open", async () => {
    stubFinePointer();
    await openForm(FORM, EVENT);
    expect(handles()).not.toHaveLength(0);

    press("Edit dates");

    await waitForFocusIn(DATES.field);
    expect(handles()).toHaveLength(0);
  });

  describe("saving", () => {
    it.each(FACTS)(
      "waits for a click away, then sends only that change (%s)",
      async (_edit, fact) => {
        await openChanged(fact);
        // Choosing, in a popup or not, is neither a save nor a click away.
        expect(editor().contains(fact.field())).toBe(true);
        expectNothingSent();

        clickAway();

        await waitForSaved(fact);
        await waitFor(() => {
          expect(screen.getByRole("status").textContent).toBe("Saved");
        });
        expect(sent()).toEqual([
          { ...SETTINGS, ...fact.changed, eventId: EVENT_ID },
        ]);
        expect(document.activeElement).toBe(document.body);
      }
    );

    it.each(FACTS)("happens when Tab leaves it (%s)", async (_edit, fact) => {
      await openChanged(fact);

      tabTo(button("Cancel"));
      await settle();
      expectNothingSent();
      tabTo(button("Edit Student number"));

      await waitForSaved(fact);
      expect(document.activeElement).toBe(button("Edit Student number"));
      expect(sent()).toHaveLength(1);
    });

    it("is open to hosts", async () => {
      await openChanged(LENGTH, { role: "host" });

      clickAway();

      await waitForSaved(LENGTH);
      expect(sent()).toHaveLength(1);
    });

    it("says so meanwhile, and sends one request", async () => {
      await openChanged(FORMAT);
      const letThrough = holdSave("event.update");

      clickAway();
      await screen.findByText("Saving…");
      clickAway();
      await settle();
      letThrough();

      await waitForSaved(FORMAT);
      expect(sent()).toHaveLength(1);
    });

    it.each(FACTS)("sends nothing when unchanged (%s)", async (_edit, fact) => {
      await openFact(fact);
      await waitForFocusIn(fact.field);

      clickAway();

      await waitForClosedEditor();
      expect(facts()).toEqual(SHOWN);
      expect(screen.getByRole("status").textContent).not.toBe("Saved");
      expectNothingSent();
    });

    it("reaches the event's bar and the list of events", async () => {
      const { queryClient } = await openChanged(DATES);
      const event = orpc.event.get.queryOptions({
        input: { eventId: EVENT_ID },
      });
      let endsOn = "2027-01-23";
      api("event.list").mockImplementation(() =>
        Promise.resolve([{ endsOn, id: EVENT_ID }])
      );
      // Only asks again once told that the list is out of date.
      const openList = async () =>
        await queryClient.fetchQuery({
          ...orpc.event.list.queryOptions(),
          staleTime: Number.POSITIVE_INFINITY,
        });
      await openList();
      endsOn = "2027-01-12";

      clickAway();

      await waitForSaved(DATES);
      expect(queryClient.getQueryData(event.queryKey)?.endsOn).toBe(endsOn);
      expect(await openList()).toMatchObject([{ endsOn }]);
    });
  });

  describe.each([
    [
      "Escape",
      () =>
        fireEvent.keyDown(firstControl(), { code: "Escape", key: "Escape" }),
    ],
    ["Cancel", () => press("Cancel")],
  ])("on %s", (_key, leave) => {
    it.each(FACTS)(
      "closes unsaved, back to its button (%s)",
      async (edit, fact) => {
        await openChanged(fact);

        leave();

        await waitForClosedEditor();
        await waitForFocus(() => button(edit));
        await settle();
        expect(facts()).toEqual(SHOWN);
        expectNothingSent();
      }
    );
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
    "stays open with the values when a save fails, with %s",
    async (_case, error, alert) => {
      await openChanged(FORMAT);
      api("event.update").mockRejectedValueOnce(error);

      clickAway();

      await screen.findByText(alert);
      screen.getByRole("radio", { checked: true, name: "In person" });
      expect(screen.getByRole("status").textContent).not.toBe("Saved");

      clickAway();
      await waitForSaved(FORMAT);
      expect(sent()).toHaveLength(2);
    }
  );

  describe("moving between editors", () => {
    it.each(FACTS)(
      "saves the name, then opens the fact chosen, keeping both (%s)",
      async (edit, fact) => {
        const { name } = await openForm(FORM, EVENT);
        press(EDIT_NAME);
        type("Event name", CHANGED_NAME);

        press(edit);

        await waitForFocusIn(fact.field);
        expect(name()).toBe(CHANGED_NAME);
        expect(
          screen.queryByRole("textbox", { name: "Event name" })
        ).toBeNull();
        await fact.change();
        clickAway();
        await waitForSaved(fact);
        expect(sent()).toEqual([
          { ...SETTINGS, eventId: EVENT_ID, name: CHANGED_NAME },
          {
            ...SETTINGS,
            ...fact.changed,
            eventId: EVENT_ID,
            name: CHANGED_NAME,
          },
        ]);
      }
    );

    it.each(FACTS)(
      "saves the fact, then opens the name, keeping both (%s)",
      async (_edit, fact) => {
        await openChanged(fact);

        press(EDIT_NAME);

        await waitForFocus(() => field("Event name"));
        expect(facts()).toEqual(shownAfter(fact));
        type("Event name", CHANGED_NAME);
        clickAway();
        await screen.findByRole("heading", { level: 3, name: CHANGED_NAME });
        expect(facts()).toEqual(shownAfter(fact));
        expect(sent().at(-1)).toEqual({
          ...SETTINGS,
          ...fact.changed,
          eventId: EVENT_ID,
          name: CHANGED_NAME,
        });
      }
    );

    it.each([
      [DATES, LENGTH],
      [LENGTH, FORMAT],
      [FORMAT, TIME_ZONE],
      [TIME_ZONE, DEADLINE],
      [DEADLINE, DATES],
    ])(
      "saves one fact, then opens another, keeping both (%#)",
      async (first, second) => {
        await openChanged(first);

        press(second.edit);

        await waitForFocusIn(second.field);
        expect(document.querySelectorAll("form")).toHaveLength(1);
        button(first.edit);
        await second.change();
        clickAway();
        await waitForClosedEditor();
        await waitForFacts(shownAfter(first).with(second.index, second.shown));
        expect(sent()).toEqual([
          { ...SETTINGS, ...first.changed, eventId: EVENT_ID },
          {
            ...SETTINGS,
            ...first.changed,
            ...second.changed,
            eventId: EVENT_ID,
          },
        ]);
      }
    );

    it.each([
      ["Edit Can you drive?", "Question"],
      ["Edit About you", "Section title"],
      ["Add a message", "Message"],
      ["Add section", "Section title"],
    ])("saves it before opening something else (%s)", async (other, input) => {
      await openChanged(LENGTH);

      press(other);

      await waitForFocus(() => field(input));
      expect(facts()).toEqual(shownAfter(LENGTH));
      expect(sent()).toHaveLength(1);
    });

    it.each([
      ["Edit Student number", "Question", "form.update"],
      ["Add a message", "Message", "form.setMessage"],
      ["Add section", "Section title", "form.create"],
    ])(
      "saves what was open before opening it (%s)",
      async (first, input, procedure) => {
        await openForm(FORM, EVENT);
        press(first);
        type(input, "Shoe size");

        press("Edit format");

        await waitForFocusIn(FORMAT.field);
        expect(screen.queryByRole("textbox", { name: input })).toBeNull();
        expect(api(procedure)).toHaveBeenCalledOnce();
        expect(sent()).toHaveLength(0);
      }
    );
  });

  it("saves before leaving the page", async () => {
    const { router } = await openChanged(LENGTH);
    const letThrough = holdSave("event.update");
    const path = () => router.state.location.pathname;

    act(() => {
      router.history.push(SETTINGS_PATH);
    });

    await waitFor(() => {
      expect(sent()).toEqual([
        { ...SETTINGS, ...LENGTH.changed, eventId: EVENT_ID },
      ]);
    });
    expect(path()).not.toBe(SETTINGS_PATH);
    letThrough();
    await waitFor(() => {
      expect(path()).toBe(SETTINGS_PATH);
    });
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(sent()).toHaveLength(1);
  });
});
