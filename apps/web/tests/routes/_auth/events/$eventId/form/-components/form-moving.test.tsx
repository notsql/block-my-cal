import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, refusal, resetApi } from "../../../../../../api-fake";
import {
  aboutYou,
  diet,
  driver,
  experience,
  logistics,
  motivation,
  studentNumber,
  year,
} from "../../../../../../components/booking/form-fixture";
import {
  drag,
  dragOnto,
  fakeRowLayout,
  handles,
  stubFinePointer,
} from "./drag";
import {
  block,
  DETAILS,
  EDIT_NAME,
  EVENT_ID,
  labels,
  openActions,
  openForm,
  pickAction,
  press,
  type,
  view,
  waitForLabels,
} from "./form-page";

const { toast } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast }));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const FORM = [
  view(studentNumber()),
  view(year()),
  view(aboutYou()),
  view(motivation()),
  view(diet()),
  view(experience()),
  view(driver()),
  view(logistics()),
];

const START = [
  "Student number",
  "Year of study",
  "About you",
  "Why robotics?",
  "Dietary needs",
  "Experience",
  "Can you drive?",
  "Logistics",
];

const ABOUT_MOVED_DOWN = [
  "Student number",
  "Year of study",
  "Experience",
  "Can you drive?",
  "About you",
  "Why robotics?",
  "Dietary needs",
  "Logistics",
];

const isOff = async (menuName: string, action: string) => {
  const menu = await openActions(menuName);
  const item = within(menu).getByRole("menuitem", { name: action });
  const off = item.getAttribute("aria-disabled") === "true";
  fireEvent.keyDown(menu, { key: "Escape" });
  await waitFor(() => {
    expect(screen.queryByRole("menu")).toBeNull();
  });

  return off;
};

describe("moving with the menus", () => {
  beforeEach(() => {
    resetApi();
    toast.error.mockReset();
  });

  it.each([
    {
      action: "Move up",
      afterId: null,
      expected: ["Year of study", "Student number", ...START.slice(2)],
      item: year(),
    },
    {
      action: "Move down",
      afterId: aboutYou().id,
      expected: [
        "Student number",
        "About you",
        "Year of study",
        ...START.slice(3),
      ],
      item: year(),
    },
    {
      action: "Move up",
      afterId: year().id,
      expected: [
        "Student number",
        "Year of study",
        "Why robotics?",
        "About you",
        ...START.slice(4),
      ],
      item: motivation(),
    },
  ])(
    "takes $item.label one place ($action)",
    async ({ action, afterId, expected, item }) => {
      const { items } = await openForm(FORM);

      await pickAction(`Question actions, ${item.label}`, action);

      await waitForLabels(expected);
      await waitFor(() => {
        expect(api("form.move").mock.calls).toEqual([
          [{ afterId, eventId: EVENT_ID, itemId: item.id }],
        ]);
      });
      expect(items().map(({ label }) => label)).toEqual(expected);
    }
  );

  it.each([
    ["Move down", "About you"],
    ["Move up", "Experience"],
  ])(
    "takes a section past the whole one beside it (%s)",
    async (action, title) => {
      const { items } = await openForm(FORM);

      await pickAction(`Section actions, ${title}`, action);

      await waitForLabels(ABOUT_MOVED_DOWN);
      await waitFor(() => {
        expect(items().map(({ label }) => label)).toEqual(ABOUT_MOVED_DOWN);
      });
    }
  );

  it("offers no move that goes nowhere", async () => {
    await openForm(FORM.slice(0, -1));

    expect(await isOff("Question actions, Student number", "Move up")).toBe(
      true
    );
    expect(await isOff("Question actions, Student number", "Move down")).toBe(
      false
    );
    expect(await isOff("Question actions, Can you drive?", "Move down")).toBe(
      true
    );
    expect(await isOff("Section actions, About you", "Move up")).toBe(true);
    expect(await isOff("Section actions, About you", "Move down")).toBe(false);
    expect(await isOff("Section actions, Experience", "Move down")).toBe(true);
  });

  it("shows a move at once, and undoes it if refused", async () => {
    await openForm(FORM);
    const answer = Promise.withResolvers<never>();
    api("form.move").mockReturnValue(answer.promise);

    await pickAction("Section actions, About you", "Move down");
    await waitForLabels(ABOUT_MOVED_DOWN);
    expect(toast.error).not.toHaveBeenCalled();

    answer.reject(refusal("NOT_FOUND", "[form] Question not found"));

    await waitForLabels(START);
    expect(toast.error).toHaveBeenCalledOnce();
    expect(toast.error.mock.calls[0]?.[0]).toBe("Question not found");
  });

  it.each([
    [
      "Question actions, Why robotics?",
      "Move down",
      "Why robotics? moved to position 2 of 2 in About you",
    ],
    [
      "Question actions, Dietary needs",
      "Move down",
      "Dietary needs moved to position 1 of 2 in Experience",
    ],
    [
      "Section actions, About you",
      "Move down",
      "About you moved to position 2 of 3",
    ],
  ])("announces where it went (%s)", async (menuName, action, message) => {
    await openForm(FORM);

    await pickAction(menuName, action);

    const news = await screen.findByText(message);
    expect(
      news.closest("[aria-live=polite], [aria-live=assertive], [role=status]")
    ).not.toBeNull();
  });

  it("is on again once opening the menu has closed the editor", async () => {
    await openForm(FORM);
    press("Edit Can you drive?");

    const menu = await openActions("Question actions, Year of study");

    await waitFor(() => {
      expect(
        within(menu)
          .getByRole("menuitem", { name: "Move up" })
          .getAttribute("aria-disabled")
      ).not.toBe("true");
    });
  });

  it("is off while a question that cannot be saved is open", async () => {
    await openForm(FORM);
    press("Edit Can you drive?");
    type("Question", " ");

    expect(await isOff("Question actions, Year of study", "Move up")).toBe(
      true
    );
    expect(await isOff("Question actions, Year of study", "Move down")).toBe(
      true
    );
    expect(await isOff("Section actions, About you", "Move down")).toBe(true);
  });
});

describe("moving while the message is being edited", () => {
  beforeEach(() => {
    resetApi();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is off in the menus while it cannot be saved", async () => {
    await openForm(FORM, { formMessage: "Welcome!" });
    press("Edit event description");
    type("Event description", "a".repeat(5001));

    expect(await isOff("Question actions, Year of study", "Move up")).toBe(
      true
    );
    expect(await isOff("Section actions, About you", "Move down")).toBe(true);
  });

  it.each([
    ["Edit event description", "Welcome!"],
    ["Add event description", ""],
  ])("offers nothing to drag (%s)", async (opener, formMessage) => {
    stubFinePointer();
    await openForm(FORM, { formMessage });
    expect(handles()).toHaveLength(START.length);

    press(opener);

    await screen.findByRole("textbox", { name: "Event description" });
    expect(handles()).toHaveLength(0);

    press("Cancel");
    await waitFor(() => {
      expect(handles()).toHaveLength(START.length);
    });
  });
});

describe("moving while the event's name is being edited", () => {
  beforeEach(() => {
    resetApi();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is off in the menus while it cannot be saved", async () => {
    await openForm(FORM);
    press(EDIT_NAME);
    type("Event name", " ");

    expect(await isOff("Question actions, Year of study", "Move up")).toBe(
      true
    );
    expect(await isOff("Section actions, About you", "Move down")).toBe(true);
  });

  it("offers nothing to drag", async () => {
    stubFinePointer();
    await openForm(FORM);
    expect(handles()).toHaveLength(START.length);

    press(EDIT_NAME);

    await screen.findByRole("textbox", { name: "Event name" });
    expect(handles()).toHaveLength(0);

    press("Cancel");
    await waitFor(() => {
      expect(handles()).toHaveLength(START.length);
    });
  });
});

describe("dragging", () => {
  let restoreLayout: () => void;

  beforeEach(() => {
    resetApi();
    stubFinePointer();
    restoreLayout = fakeRowLayout();
  });

  afterEach(() => {
    restoreLayout();
    vi.unstubAllGlobals();
  });

  it("offers one handle for each question and section", async () => {
    await openForm(FORM);

    expect(handles()).toHaveLength(START.length);
  });

  it.each([
    [
      "below a question in its block",
      "Student number",
      "below",
      "Year of study",
      year().id,
      ["Year of study", "Student number", ...START.slice(2)],
    ],
    [
      "above the very first question",
      "Can you drive?",
      "above",
      "Student number",
      null,
      [
        "Can you drive?",
        ...START.filter((label) => label !== "Can you drive?"),
      ],
    ],
    [
      "above a question in another block",
      "Student number",
      "above",
      "Dietary needs",
      motivation().id,
      [
        "Year of study",
        "About you",
        "Why robotics?",
        "Student number",
        ...START.slice(4),
      ],
    ],
  ] as const)(
    "drops a question %s",
    async (_case, label, half, over, afterId, expected) => {
      await openForm(FORM);

      drag(label, half, over);

      await waitForLabels([...expected]);
      await waitFor(() => {
        expect(api("form.move").mock.calls).toEqual([
          [
            {
              afterId,
              eventId: EVENT_ID,
              itemId: FORM.find((item) => item.label === label)?.id,
            },
          ],
        ]);
      });
    }
  );

  it.each(["Name", "Email"])(
    "puts a question dropped on the guest's %s first in the details",
    async (label) => {
      await openForm(FORM);
      const input = within(block(DETAILS)).getByRole("textbox", {
        name: (name) => name.startsWith(label),
      });

      dragOnto("Can you drive?", input);

      await waitForLabels([
        "Can you drive?",
        ...START.filter((other) => other !== "Can you drive?"),
      ]);
      await waitFor(() => {
        expect(api("form.move").mock.calls).toEqual([
          [{ afterId: null, eventId: EVENT_ID, itemId: driver().id }],
        ]);
      });
    }
  );

  it("drops a section after the whole of another", async () => {
    const { items } = await openForm(FORM);

    drag("About you", "below", "Can you drive?");

    await waitForLabels(ABOUT_MOVED_DOWN);
    await waitFor(() => {
      expect(items().map(({ label }) => label)).toEqual(ABOUT_MOVED_DOWN);
    });
    expect(api("form.move")).toHaveBeenCalledOnce();
  });

  it("does nothing when dropped where it already is", async () => {
    await openForm(FORM);

    drag("Year of study", "below", "Year of study");
    drag("Year of study", "below", "Student number");
    drag("Student number", "above", "Year of study");
    expect(labels()).toEqual(START);

    // A real move afterwards is the first the server hears of.
    drag("Year of study", "above", "Student number");
    await waitFor(() => {
      expect(api("form.move").mock.calls).toEqual([
        [{ afterId: null, eventId: EVENT_ID, itemId: year().id }],
      ]);
    });
  });

  it("does nothing while a question is being edited", async () => {
    await openForm(FORM);
    press("Edit Can you drive?");
    type("Question", "Do you drive?");

    drag("Year of study", "above", "Student number");

    expect(labels().slice(0, 2)).toEqual(["Student number", "Year of study"]);
    expect(api("form.move")).not.toHaveBeenCalled();
  });
});
