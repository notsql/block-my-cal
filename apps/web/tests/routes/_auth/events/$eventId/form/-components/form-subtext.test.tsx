import { fireEvent, screen, waitFor, within } from "@testing-library/react";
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
import {
  button,
  clickAway,
  expectNothingSent,
  field,
  holdSave,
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

const ACTIONS = /^(?:Question|Section) actions, /u;
const HELP = "On your card.";
const INTRO = "So we can place you.";
const FORM = [
  view(studentNumber({ description: HELP })),
  view(driver()),
  view(aboutYou({ description: INTRO })),
];

// An item with subtext, and the editor's fields for its title and that text.
const QUESTION = {
  label: "Student number",
  subtext: HELP,
  textField: "Help text",
  titleField: "Question",
};
const SECTION = {
  label: "About you",
  subtext: INTRO,
  textField: "Description",
  titleField: "Section title",
};

const BOX = new DOMRect(100, 200, 300, 40);
const INSIDE = { clientX: 150, clientY: 220 };
const OUTSIDE = { clientX: 150, clientY: 180 };

// jsdom lays nothing out, so this says where the text is.
const placeSubtext = (subtext: string, box = BOX) => {
  vi.spyOn(screen.getByText(subtext), "getBoundingClientRect").mockReturnValue(
    box
  );
};

// A mouse click on a row, which its Edit button covers, so the button gets it wherever it is.
const clickRow = (label: string, at: { clientX: number; clientY: number }) => {
  const edit = button(`Edit ${label}`);
  const pointer = { ...at, button: 0, isPrimary: true, pointerType: "mouse" };

  fireEvent.pointerDown(edit, { ...pointer, buttons: 1 });
  fireEvent.mouseDown(edit, { ...at, buttons: 1, detail: 1 });
  edit.focus();
  fireEvent.pointerUp(edit, pointer);
  fireEvent.mouseUp(edit, { ...at, detail: 1 });
  fireEvent.click(edit, { ...at, detail: 1 });
};

const clickSubtext = (label: string, subtext: string) => {
  placeSubtext(subtext);
  clickRow(label, INSIDE);
};

// What Enter or Space on the Edit button sends.
const openFromKeyboard = (label: string) => {
  const edit = button(`Edit ${label}`);
  edit.focus();
  fireEvent.click(edit, { detail: 0 });
};

const expectToStayAt = async (name: string) => {
  await waitForFocus(() => field(name));
  await settle();
  expect(document.activeElement).toBe(field(name));
};

const expectCaretAtEnd = (name: string) => {
  const { selectionEnd, selectionStart, value } = field(
    name
  ) as HTMLTextAreaElement;

  expect(value).not.toBe("");
  expect([selectionStart, selectionEnd]).toEqual([value.length, value.length]);
};

describe("clicking the text under a title", () => {
  beforeEach(() => {
    resetApi();
  });

  it.each([studentNumber, motivation, year, diet, driver])(
    "opens a question at the end of its help text (%#)",
    async (item) => {
      await openForm([view(item({ description: HELP }))]);

      clickSubtext(item().label, HELP);

      await expectToStayAt("Help text");
      expectCaretAtEnd("Help text");
    }
  );

  it("opens a section at the end of its description", async () => {
    await openForm(FORM);

    clickSubtext("About you", INTRO);

    await expectToStayAt("Description");
    expectCaretAtEnd("Description");
  });

  describe.each([QUESTION, SECTION])(
    "for $label",
    ({ label, subtext, textField, titleField }) => {
      it.each([
        ["above", { clientX: 150, clientY: 180 }],
        ["below", { clientX: 150, clientY: 260 }],
        ["left of", { clientX: 80, clientY: 220 }],
        ["right of", { clientX: 420, clientY: 220 }],
      ])("starts at the title on a click %s it", async (_case, at) => {
        await openForm(FORM);
        placeSubtext(subtext);

        clickRow(label, at);

        await expectToStayAt(titleField);
      });

      it("starts at the title from the keyboard", async () => {
        await openForm(FORM);
        // Even where a click without a position would seem to be on the text.
        placeSubtext(subtext, new DOMRect(-10, -10, 300, 40));

        openFromKeyboard(label);

        await expectToStayAt(titleField);
      });

      it.each([
        [
          "Escape",
          () => fireEvent.keyDown(field(textField), { key: "Escape" }),
        ],
        ["Cancel", () => press("Cancel")],
      ])("goes back to its Edit button on %s", async (_case, leave) => {
        await openForm(FORM);
        clickSubtext(label, subtext);
        await expectToStayAt(textField);
        type(textField, "Something else");

        leave();

        await waitForFocus(() => button(`Edit ${label}`));
        await waitForClosedEditor();
        expectNothingSent();

        placeSubtext(subtext);
        clickRow(label, OUTSIDE);
        await expectToStayAt(titleField);
      });

      it("saves on a click away, and starts at the title next time", async () => {
        const { items } = await openForm(FORM);
        clickSubtext(label, subtext);
        await expectToStayAt(textField);
        type(textField, "Something else");

        clickAway();

        await waitForClosedEditor();
        expect(api("form.update")).toHaveBeenCalledOnce();
        expect(items().map(({ description }) => description)).toContain(
          "Something else"
        );

        openFromKeyboard(label);
        await expectToStayAt(titleField);
      });

      it("saves the question already open first", async () => {
        const { items } = await openForm(FORM);
        press("Edit Can you drive?");
        type("Question", "Do you drive?");

        clickSubtext(label, subtext);

        await screen.findByRole("button", { name: "Edit Do you drive?" });
        await expectToStayAt(textField);
        expectCaretAtEnd(textField);
        expect(api("form.update")).toHaveBeenCalledOnce();
        expect(items()[1]?.label).toBe("Do you drive?");
      });

      it("is forgotten when the question already open has a problem", async () => {
        await openForm(FORM);
        press("Edit Can you drive?");
        type("Question", " ");

        clickSubtext(label, subtext);

        await screen.findByText("Enter a question or title");
        await expectToStayAt("Question");
        expect(field("Question")).toHaveProperty("value", " ");
        button(`Edit ${label}`);
        expectNothingSent();

        press("Cancel");
        await waitForClosedEditor();
        openFromKeyboard(label);
        await expectToStayAt(titleField);
        expect(field(titleField)).toHaveProperty("value", label);
      });

      it("adds no button or tab stop", async () => {
        await openForm(FORM);
        const text = screen.getByText(subtext);
        const row = button(`Edit ${label}`).parentElement;

        expect(text.tabIndex).toBe(-1);
        expect(text.closest("a, button, [role=button], [tabindex]")).toBeNull();
        expect(
          within(row as HTMLElement)
            .getAllByRole("button")
            .map((control) => control.getAttribute("aria-label"))
        ).toEqual([`Edit ${label}`, expect.stringMatching(ACTIONS)]);
      });
    }
  );

  it("starts at the title of a question without help text", async () => {
    await openForm(FORM);
    placeSubtext(HELP);

    clickRow("Can you drive?", INSIDE);

    await expectToStayAt("Question");
    expect(field("Question")).toHaveProperty("value", "Can you drive?");
  });

  it("is forgotten when another is chosen while a save is on its way", async () => {
    await openForm(FORM);
    press("Edit Can you drive?");
    type("Question", "Do you drive?");
    const letThrough = holdSave("form.update");

    clickSubtext("Student number", HELP);
    await waitFor(() => {
      expect(api("form.update")).toHaveBeenCalledOnce();
    });
    placeSubtext(INTRO);
    clickRow("About you", OUTSIDE);
    letThrough();

    await expectToStayAt("Section title");
    expect(field("Section title")).toHaveProperty("value", "About you");
  });
});
