import { act, fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, resetApi } from "../../../../../../api-fake";
import {
  aboutYou,
  diet,
  driver,
  motivation,
  studentNumber,
  year,
} from "../../../../../../components/booking/form-fixture";
import { EVENT, FACTS, SHOWN } from "./facts";
import {
  block,
  boxesOf,
  button,
  DETAILS,
  EDIT_NAME,
  field,
  openForm,
  press,
  TIMES,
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

const HELP = "On your card.";
const INTRO = "So we can place you.";
const EDIT_QUESTION = "Edit Student number";

interface Point {
  clientX: number;
  clientY: number;
}

// Pieces are stacked in order, each 300 by 40 with a gap of 20 below.
const LEFT = 100;
const RIGHT = 400;
const HEIGHT = 40;
const STEP = 60;
const top = (index: number) => 200 + index * STEP;
const inside = (index: number): Point => ({
  clientX: 250,
  clientY: top(index) + HEIGHT / 2,
});
const below = (index: number): Point => ({
  clientX: 250,
  clientY: top(index) + HEIGHT + 10,
});

// jsdom lays nothing out, so this says where the pieces are.
const place = (pieces: Element[]) => {
  for (const [index, piece] of pieces.entries()) {
    vi.spyOn(piece, "getBoundingClientRect").mockReturnValue(
      new DOMRect(LEFT, top(index), RIGHT - LEFT, HEIGHT)
    );
  }
};

const point = (edit: string, at: Point, pointerType = "mouse") => {
  fireEvent.pointerMove(button(edit), { ...at, isPrimary: true, pointerType });
};

const leave = (edit: string) => {
  fireEvent.pointerLeave(button(edit), { pointerType: "mouse" });
};

const pointed = () => [...document.querySelectorAll("[data-pointed]")];

const expectPointed = (piece: Element) => {
  expect(pointed()).toHaveLength(1);
  expect(pointed()[0]).toBe(piece);
  expect(piece.getAttribute("data-pointed")).toBe("");
};

const rowOf = (edit: string) => button(edit).parentElement as HTMLElement;

const closest = (element: Element, selector: string): Element => {
  const found = element.closest(selector);

  if (found === null) {
    throw new Error(`Nothing around it matches ${selector}`);
  }

  return found;
};

const titleOf = (label: string) =>
  closest(
    within(rowOf(`Edit ${label}`)).getByText(label),
    "label, [data-slot=field-label]"
  );

// The whole bordered box of an option.
const optionBox = (option: string) =>
  closest(screen.getByText(option), "label");

const answerBox = (label: string) => {
  const box = rowOf(`Edit ${label}`).querySelector("input, textarea");

  if (box === null) {
    throw new Error("The question has no text box");
  }

  return box;
};

const expectEachPointed = (edit: string, pieces: Element[]) => {
  place(pieces);

  for (const [index, piece] of pieces.entries()) {
    point(edit, inside(index));
    expectPointed(piece);
  }
  for (const index of pieces.keys()) {
    point(edit, inside(index));
    point(edit, below(index));
    expect(pointed()).toEqual([]);
  }
};

const openQuestion = async () => {
  const page = await openForm([view(studentNumber({ description: HELP }))]);
  const pieces = [
    titleOf("Student number"),
    screen.getByText(HELP),
    answerBox("Student number"),
  ] as const;
  place([...pieces]);

  return { ...page, pieces };
};

describe("pointing at a closed row", () => {
  beforeEach(() => {
    resetApi();
  });

  it.each([studentNumber, motivation])(
    "marks a text question's title, help text or text box (%#)",
    async (item) => {
      const { label } = item();
      await openForm([view(item({ description: HELP }))]);

      expectEachPointed(`Edit ${label}`, [
        titleOf(label),
        screen.getByText(HELP),
        answerBox(label),
      ]);
    }
  );

  it.each([
    [year, ["First", "Second", "Third"]],
    [diet, ["Vegan", "Halal", "No nuts"]],
    [driver, ["Yes", "No"]],
  ] as const)(
    "marks a choice question's title, help text or one option (%#)",
    async (item, options) => {
      const { label } = item();
      await openForm([view(item({ description: HELP }))]);

      expectEachPointed(`Edit ${label}`, [
        titleOf(label),
        screen.getByText(HELP),
        ...options.map(optionBox),
      ]);
    }
  );

  it("marks a section's heading or description", async () => {
    await openForm([view(aboutYou({ description: INTRO }))]);

    const heading = screen.getByRole("heading", { name: "About you" });
    const boxes = boxesOf(INTRO);
    place([heading]);
    for (const box of boxes) {
      vi.spyOn(box, "getBoundingClientRect").mockReturnValue(
        new DOMRect(LEFT, top(1), RIGHT - LEFT, HEIGHT)
      );
    }

    point("Edit About you", inside(0));
    expectPointed(heading);
    point("Edit About you", inside(1));
    expect(pointed()).toHaveLength(1);
    expect(boxes).toContain(pointed()[0]);
    point("Edit About you", below(1));
    expect(pointed()).toEqual([]);
  });

  it("marks the event's name", async () => {
    await openForm([], EVENT);

    expectEachPointed(EDIT_NAME, [
      within(rowOf(EDIT_NAME)).getByRole("heading"),
    ]);
  });

  it.each(FACTS)(
    "marks the icon and text together for %s",
    async (edit, fact) => {
      await openForm([], EVENT);
      const line = rowOf(edit).querySelector("svg")
        ?.parentElement as HTMLElement;
      expect(line.textContent).toBe(SHOWN[fact.index]);

      expectEachPointed(edit, [line]);
    }
  );

  it("marks the message as one piece", async () => {
    await openForm([], { formMessage: "Welcome!\n\nBring your card." });
    const shown = rowOf("Edit message").querySelector("[inert]") as HTMLElement;
    const text = shown.textContent;
    // The visible copy and what directly holds its paragraphs are the same box.
    for (const box of [shown, ...shown.children]) {
      place([box]);
    }

    for (const clientY of [top(0) + 1, top(0) + HEIGHT - 1]) {
      point("Edit message", { clientX: 250, clientY });

      const [piece, ...others] = pointed();
      expect(others).toEqual([]);
      expect(piece?.textContent).toBe(text);
      expect(shown.contains(piece ?? null)).toBe(true);
    }

    point("Edit message", below(0));
    expect(pointed()).toEqual([]);
  });

  it.each([
    ["top left", { clientX: LEFT, clientY: top(1) }],
    ["bottom right", { clientX: RIGHT, clientY: top(1) + HEIGHT }],
  ])("counts the %s corner as part of a piece", async (_case, at) => {
    const { pieces } = await openQuestion();

    point(EDIT_QUESTION, at);

    expectPointed(pieces[1]);
  });

  it.each([
    ["left of", { clientX: LEFT - 1, clientY: top(1) + 1 }],
    ["right of", { clientX: RIGHT + 1, clientY: top(1) + 1 }],
    ["above", { clientX: 250, clientY: top(1) - 1 }],
    ["below", { clientX: 250, clientY: top(1) + HEIGHT + 1 }],
  ])("marks nothing just %s a piece", async (_case, at) => {
    const { pieces } = await openQuestion();
    point(EDIT_QUESTION, inside(1));
    expectPointed(pieces[1]);

    point(EDIT_QUESTION, at);

    expect(pointed()).toEqual([]);
  });

  it("marks nothing once the pointer leaves, nor on what cannot be changed", async () => {
    const { pieces } = await openQuestion();
    point(EDIT_QUESTION, inside(0));
    expectPointed(pieces[0]);

    leave(EDIT_QUESTION);
    expect(pointed()).toEqual([]);

    const fixed = [
      within(block(DETAILS)).getByText("Name"),
      within(block(DETAILS)).getByText("Email"),
      within(block(TIMES)).getByRole("heading", { name: TIMES }),
    ];
    place(fixed);
    for (const [index, element] of fixed.entries()) {
      fireEvent.pointerMove(element, {
        ...inside(index),
        pointerType: "mouse",
      });
      expect(pointed()).toEqual([]);
    }
  });

  it("follows a pen but not a finger", async () => {
    const { pieces } = await openQuestion();

    point(EDIT_QUESTION, inside(0), "touch");
    expect(pointed()).toEqual([]);

    point(EDIT_QUESTION, inside(0), "pen");
    expectPointed(pieces[0]);
  });

  it("still opens the editor at the piece clicked, and is unmarked after Cancel", async () => {
    const { pieces } = await openQuestion();
    point(EDIT_QUESTION, inside(1));
    expectPointed(pieces[1]);

    fireEvent.click(button(EDIT_QUESTION), { ...inside(1), detail: 1 });
    await waitForFocus(() => field("Help text"));
    expect(pointed()).toEqual([]);

    press("Cancel");
    await waitForClosedEditor();
    expect(pointed()).toEqual([]);

    const title = titleOf("Student number");
    place([title]);
    point(EDIT_QUESTION, inside(0));
    expectPointed(title);
  });

  it("leaves no old mark when the question changes under the pointer", async () => {
    const { pieces, queryClient } = await openQuestion();
    point(EDIT_QUESTION, inside(0));
    expectPointed(pieces[0]);

    // Someone else makes it a choice, without help text.
    const changed = view(
      studentNumber({ kind: "single_choice", options: ["One", "Two"] })
    );
    api("form.get").mockImplementation(() => Promise.resolve([changed]));
    await act(async () => {
      await queryClient.invalidateQueries();
    });
    await screen.findByText("Two");

    expectEachPointed(EDIT_QUESTION, [
      titleOf("Student number"),
      optionBox("One"),
      optionBox("Two"),
    ]);
    leave(EDIT_QUESTION);
    expect(pointed()).toEqual([]);
  });
});
