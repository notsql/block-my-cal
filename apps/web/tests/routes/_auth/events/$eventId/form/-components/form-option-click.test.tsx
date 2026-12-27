import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, resetApi } from "../../../../../../api-fake";
import {
  diet,
  driver,
  motivation,
  studentNumber,
  year,
} from "../../../../../../components/booking/form-fixture";
import { pickSelectOption } from "../../../../../../pick-select-option";
import {
  button,
  expectNothingSent,
  field,
  openForm,
  press,
  settle,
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

const HELP = "Pick what fits.";
const YEARS = ["First", "Second", "Third"];
const DIETS = ["Vegan", "Halal", "No nuts"];

interface Point {
  clientX: number;
  clientY: number;
}

// Pieces are stacked in order, each 300 by 40 with a gap of 20 below.
const LEFT = 100;
const RIGHT = 400;
const HEIGHT = 40;
const top = (index: number) => 200 + index * 60;
const inside = (index: number): Point => ({
  clientX: 250,
  clientY: top(index) + HEIGHT / 2,
});

const boxAround = (text: string): Element => {
  const element = screen.getByText(text);

  return element.closest("label") ?? element;
};

// jsdom lays nothing out, so this says where the pieces are.
const place = (pieces: Element[]) => {
  for (const [index, piece] of pieces.entries()) {
    vi.spyOn(piece, "getBoundingClientRect").mockReturnValue(
      new DOMRect(LEFT, top(index), RIGHT - LEFT, HEIGHT)
    );
  }
};

const placeOptions = (options: string[]) => {
  place(options.map(boxAround));
};

// A click on a row, which its Edit button covers, so the button gets it wherever it is.
const clickRow = (label: string, at: Point, pointerType = "mouse") => {
  const edit = button(`Edit ${label}`);
  const pointer = { ...at, button: 0, isPrimary: true, pointerType };

  fireEvent.pointerDown(edit, { ...pointer, buttons: 1 });
  fireEvent.mouseDown(edit, { ...at, buttons: 1, detail: 1 });
  edit.focus();
  fireEvent.pointerUp(edit, pointer);
  fireEvent.mouseUp(edit, { ...at, detail: 1 });
  fireEvent.click(edit, { ...at, detail: 1 });
};

// What Enter or Space on the Edit button sends.
const openFromKeyboard = (label: string, at?: Point) => {
  const edit = button(`Edit ${label}`);
  edit.focus();
  fireEvent.click(edit, { ...at, detail: 0 });
};

const expectToStayAt = async (name: string, value: string) => {
  await waitForFocus(() => field(name));
  await settle();
  expect(document.activeElement).toBe(field(name));
  expect(field(name)).toHaveProperty("value", value);
};

const expectCaretAtEnd = (name: string) => {
  const { selectionEnd, selectionStart, value } = field(
    name
  ) as HTMLInputElement;

  expect([selectionStart, selectionEnd]).toEqual([value.length, value.length]);
};

const openAtSecondYear = async () => {
  const page = await openForm([view(year())]);
  placeOptions(YEARS);
  clickRow("Year of study", inside(1));
  await expectToStayAt("Option 2", "Second");

  return page;
};

describe("clicking an option of a closed question", () => {
  beforeEach(() => {
    resetApi();
  });

  describe.each([
    ["Choose one", year, YEARS],
    ["Choose several", diet, DIETS],
  ] as const)("for %s", (_kind, item, options) => {
    it.each([0, 1, 2])(
      "opens the editor at the end of that option's field (%#)",
      async (index) => {
        await openForm([view(item({ description: HELP }))]);
        placeOptions([...options]);

        clickRow(item().label, inside(index));

        const name = `Option ${index + 1}`;
        await expectToStayAt(name, options[index] ?? "");
        expectCaretAtEnd(name);
      }
    );
  });

  it.each(["touch", "pen"])("works with a %s", async (pointerType) => {
    await openForm([view(year())]);
    placeOptions(YEARS);

    clickRow("Year of study", inside(2), pointerType);

    await expectToStayAt("Option 3", "Third");
  });

  it.each([
    ["top left", { clientX: LEFT, clientY: top(1) }],
    ["bottom right", { clientX: RIGHT, clientY: top(1) + HEIGHT }],
  ])("counts the %s corner of the option's box", async (_case, at) => {
    await openForm([view(year())]);
    placeOptions(YEARS);

    clickRow("Year of study", at);

    await expectToStayAt("Option 2", "Second");
  });

  it("saves the question already open first", async () => {
    const { items } = await openForm([view(driver()), view(year())]);
    press("Edit Can you drive?");
    type("Question", "Do you drive?");
    placeOptions(YEARS);

    clickRow("Year of study", inside(1));

    await screen.findByRole("button", { name: "Edit Do you drive?" });
    await expectToStayAt("Option 2", "Second");
    expectCaretAtEnd("Option 2");
    expect(api("form.update")).toHaveBeenCalledOnce();
    expect(items()[0]?.label).toBe("Do you drive?");
  });

  it("is forgotten when the question already open has a problem", async () => {
    await openForm([view(driver()), view(year())]);
    press("Edit Can you drive?");
    type("Question", " ");
    placeOptions(YEARS);

    clickRow("Year of study", inside(1));

    await screen.findByText("Enter a question or title");
    await expectToStayAt("Question", " ");
    expectNothingSent();

    press("Cancel");
    await waitForClosedEditor();
    openFromKeyboard("Year of study");
    await expectToStayAt("Question", "Year of study");
  });

  it.each([
    ["between two options", { clientX: 250, clientY: top(1) - 10 }],
    ["just left of an option", { clientX: LEFT - 1, clientY: top(1) + 1 }],
    ["just right of an option", { clientX: RIGHT + 1, clientY: top(1) + 1 }],
  ])("starts at the title on a click %s", async (_case, at) => {
    await openForm([view(year())]);
    placeOptions(YEARS);

    clickRow("Year of study", at);

    await expectToStayAt("Question", "Year of study");
  });

  it.each([
    ["title", 0, "Question", "Year of study"],
    ["help text", 1, "Help text", HELP],
  ] as const)(
    "starts at the %s when that is clicked",
    async (_case, index, name, value) => {
      await openForm([view(year({ description: HELP }))]);
      place(["Year of study", HELP, ...YEARS].map(boxAround));

      clickRow("Year of study", inside(index));

      await expectToStayAt(name, value);
    }
  );

  it("starts at the title from the keyboard", async () => {
    await openForm([view(year())]);
    placeOptions(YEARS);

    // Even where the click would seem to be on an option.
    openFromKeyboard("Year of study", inside(1));

    await expectToStayAt("Question", "Year of study");
  });

  it.each([0, 1])("starts at the title for Yes or No (%#)", async (index) => {
    await openForm([view(driver())]);
    placeOptions(["Yes", "No"]);

    clickRow("Can you drive?", inside(index));

    await expectToStayAt("Question", "Can you drive?");
  });

  it.each([studentNumber, motivation])(
    "starts at the title for a text question's answer box (%#)",
    async (item) => {
      const { label } = item();
      await openForm([view(item())]);
      const box = button(`Edit ${label}`).parentElement?.querySelector(
        "input, textarea"
      );
      place([box as Element]);

      clickRow(label, inside(0));

      await expectToStayAt("Question", label);
    }
  );

  it.each([
    ["Escape", () => fireEvent.keyDown(field("Option 2"), { key: "Escape" })],
    ["Cancel", () => press("Cancel")],
  ])(
    "goes back to the Edit button on %s, and starts at the title next time",
    async (_case, leave) => {
      await openAtSecondYear();

      leave();

      await waitForFocus(() => button("Edit Year of study"));
      await waitForClosedEditor();
      expectNothingSent();

      openFromKeyboard("Year of study");
      await expectToStayAt("Question", "Year of study");
    }
  );

  it("leaves focus to the options added and removed afterwards", async () => {
    await openAtSecondYear();

    press("Add option");
    await expectToStayAt("Option 4", "");

    press("Remove option 1");
    await expectToStayAt("Option 1", "Second");
  });

  it("does not take focus back when the type is changed afterwards", async () => {
    await openAtSecondYear();

    await pickSelectOption("Type", "Yes or no");
    await pickSelectOption("Type", "Choose several");
    await settle();

    expect(field("Option 2")).toHaveProperty("value", "Second");
    expect(document.activeElement).not.toBe(field("Option 2"));
  });
});
