import { ANSWER_FORMATS } from "@bmc/models/answer-pattern";
import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, resetApi } from "../../../../../../api-fake";
import { click } from "../../../../../../click";
import {
  driver,
  motivation,
  STUDENT_PATTERN,
  studentNumber,
  withoutPattern,
  year,
} from "../../../../../../components/booking/form-fixture";
import { follows } from "../../../../../../components/booking/question-queries";
import { selectedOption } from "../../../../../../pick-select-option";
import { visibleText } from "../../../../../../visible-text";
import {
  button,
  clickAway,
  expectNothingSent,
  field,
  openForm,
  pickAction,
  press,
  settle,
  type,
  view,
  waitForClosedEditor,
  waitForFocus,
  waitForLabels,
} from "./form-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const ADD = "Add answer format";
const FORMAT = "Answer format";
const REGEX = "Regex";
const MESSAGE = "Error message";
const COURSE = String.raw`(IS|CS)\d{3}`;
const PRESETS = ["Email", "Phone number", "Number", "Link"];

const patternOf = (label: string) =>
  ANSWER_FORMATS.find((format) => format.label === label)?.pattern;

const queryFormat = () => screen.queryByRole("combobox", { name: FORMAT });

const queryAdd = () => screen.queryByRole("button", { name: ADD });

const queryRegex = () => screen.queryByRole("textbox", { name: REGEX });

// Picks from a Select as a person does, with every event a click sends.
const pick = async (select: string, option: string) => {
  click(screen.getByRole("combobox", { name: select }));
  const list = await screen.findByRole("listbox");
  click(within(list).getByRole("option", { name: option }));
  await waitFor(() => {
    expect(screen.queryByRole("listbox")).toBeNull();
  });
  await settle();
};

const openStudentNumber = async (pattern = "") => {
  const form = await openForm([
    view(studentNumber({ pattern })),
    view(driver()),
  ]);
  press("Edit Student number");

  return form;
};

// Opens it and asks for the format, which it does not have yet.
const openAndAdd = async () => {
  const form = await openStudentNumber();
  press(ADD);

  return form;
};

const sentPattern = () => api("form.update").mock.calls[0]?.[0].pattern;

describe("a short answer's format", () => {
  beforeEach(() => {
    resetApi();
  });

  it("waits to be asked for", async () => {
    await openForm([]);
    press("Add question to Your details");

    expect(queryFormat()).toBeNull();
    expect(queryRegex()).toBeNull();
    expect(visibleText(button(ADD))).toBe("Answer format");
    expect(button(ADD).querySelector("svg")).not.toBeNull();
  });

  it("is shown in place, focused and closed, as any text", async () => {
    await openAndAdd();
    const select = screen.getByRole("combobox", { name: FORMAT });

    await waitForFocus(() => select);
    await settle();
    expect(document.activeElement).toBe(select);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(await selectedOption(FORMAT)).toBe("Any text");
    expect(queryRegex()).toBeNull();
    expect(queryAdd()).toBeNull();
    expect(
      follows(screen.getByRole("combobox", { name: "Type" }), select)
    ).toBe(true);

    click(select);
    const list = await screen.findByRole("listbox");
    expect(
      within(list)
        .getAllByRole("option")
        .map(({ textContent }) => textContent)
    ).toEqual(["Any text", ...PRESETS, "Custom"]);
  });

  it("takes the place of its button, after Required", async () => {
    await openStudentNumber();
    const required = screen.getByRole("switch", { name: "Required" });
    expect(follows(field("Help text"), required)).toBe(true);
    expect(follows(required, button(ADD))).toBe(true);

    press(ADD);

    expect(
      follows(required, screen.getByRole("combobox", { name: FORMAT }))
    ).toBe(true);
    expect(queryAdd()).toBeNull();
  });

  it("changes nothing by being shown", async () => {
    await openAndAdd();
    await waitForFocus(() => screen.getByRole("combobox", { name: FORMAT }));

    clickAway();

    await waitForClosedEditor();
    expectNothingSent();
    press("Edit Student number");
    button(ADD);
    expect(queryFormat()).toBeNull();
  });

  it("is offered for no other type", async () => {
    await openForm([view(motivation()), view(year()), view(driver())]);

    for (const label of ["Why robotics?", "Year of study", "Can you drive?"]) {
      press(`Edit ${label}`);
      expect(field("Question")).toHaveProperty("value", label);
      expect(queryFormat()).toBeNull();
      expect(queryAdd()).toBeNull();
      press("Cancel");
    }

    press("Edit Why robotics?");
    await pick("Type", "Short answer");
    button(ADD);
    expect(queryFormat()).toBeNull();
  });

  it.each(PRESETS)("saves %s, and shows it again", async (label) => {
    await openAndAdd();

    await pick(FORMAT, label);
    // Picking it is not a click away.
    expectNothingSent();
    expect(await selectedOption(FORMAT)).toBe(label);
    expect(queryRegex()).toBeNull();
    clickAway();

    await waitForClosedEditor();
    expect(sentPattern()).toBe(patternOf(label));
    press("Edit Student number");
    expect(await selectedOption(FORMAT)).toBe(label);
    expect(queryAdd()).toBeNull();
  });

  it("can go back to any text", async () => {
    await openStudentNumber(STUDENT_PATTERN);

    await pick(FORMAT, "Any text");
    expect(queryRegex()).toBeNull();
    // The select stays until the editor closes.
    expect(await selectedOption(FORMAT)).toBe("Any text");
    expect(queryAdd()).toBeNull();
    clickAway();

    await waitForClosedEditor();
    expect(sentPattern()).toBe("");
    press("Edit Student number");
    button(ADD);
    expect(queryFormat()).toBeNull();
  });

  describe("made from a regex", () => {
    it("is saved with the message guests see, and opens with both", async () => {
      await openAndAdd();
      await pick(FORMAT, "Custom");
      type(REGEX, COURSE);
      type(MESSAGE, "Enter a course code");

      clickAway();

      await waitForClosedEditor();
      expect(api("form.update").mock.calls[0]?.[0]).toMatchObject({
        pattern: COURSE,
        patternMessage: "Enter a course code",
      });
      press("Edit Student number");
      expect(await selectedOption(FORMAT)).toBe("Custom");
      expect(field(REGEX)).toHaveProperty("value", COURSE);
      expect(field(MESSAGE)).toHaveProperty("value", "Enter a course code");
    });

    it("shows one saved from an example, and leaves it alone when unchanged", async () => {
      await openStudentNumber(STUDENT_PATTERN);

      expect(await selectedOption(FORMAT)).toBe("Custom");
      expect(field(REGEX)).toHaveProperty("value", STUDENT_PATTERN);

      clickAway();
      await waitForClosedEditor();
      expectNothingSent();
    });

    it("is not saved while the regex could be slow", async () => {
      await openAndAdd();
      await pick(FORMAT, "Custom");
      type(REGEX, "(a+)+");

      clickAway();

      await screen.findByText(
        "This regex could be too slow. Avoid repeats inside repeats, like (a+)+"
      );
      expect(field(REGEX).getAttribute("aria-invalid")).toBe("true");
      expectNothingSent();
    });
  });

  it("goes when the type changes, even an unfinished one", async () => {
    await openStudentNumber(patternOf("Email"));
    await pick(FORMAT, "Custom");
    type(REGEX, "(");

    await pick("Type", "Paragraph");
    expect(queryFormat()).toBeNull();
    expect(queryRegex()).toBeNull();
    clickAway();

    await waitForClosedEditor();
    expect(api("form.update").mock.calls[0]?.[0]).toMatchObject({
      kind: "long_text",
      pattern: "",
    });
  });

  it("is asked for afresh when the type changes back", async () => {
    await openStudentNumber(patternOf("Email"));
    await pick(FORMAT, "Custom");
    type(REGEX, "(");

    await pick("Type", "Paragraph");
    await pick("Type", "Short answer");
    expect(queryFormat()).toBeNull();
    expect(queryRegex()).toBeNull();
    press(ADD);
    expect(await selectedOption(FORMAT)).toBe("Any text");
    clickAway();

    await waitForClosedEditor();
    expect(sentPattern()).toBe("");
  });

  it.each([
    [patternOf("Email"), false, "Short answer, Email, optional"],
    [patternOf("Phone number"), true, "Short answer, Phone number, required"],
    [STUDENT_PATTERN, false, "Short answer, like A0000000A, optional"],
    ["", false, "Short answer, optional"],
  ])(
    "is named on the Edit button (%#)",
    async (pattern, required, description) => {
      await openForm([view(studentNumber({ pattern, required }))]);

      screen.getByRole("button", { description, name: "Edit Student number" });
    }
  );

  it("is kept by a duplicate", async () => {
    const { items } = await openForm([
      view(
        studentNumber({
          pattern: COURSE,
          patternMessage: "Enter a course code",
        })
      ),
    ]);

    await pickAction("Question actions, Student number", "Duplicate");

    await waitForLabels(["Student number", "Student number"]);
    expect(api("form.create").mock.calls[0]?.[0]).toMatchObject({
      pattern: COURSE,
      patternMessage: "Enter a course code",
    });
    expect(items()[1]?.pattern).toBe(COURSE);
  });

  it("is any text when an older API sends none", async () => {
    await openForm([withoutPattern(view(studentNumber()))]);
    screen.getByRole("button", {
      description: "Short answer, optional",
      name: "Edit Student number",
    });

    press("Edit Student number");
    expect(queryFormat()).toBeNull();
    press(ADD);
    expect(await selectedOption(FORMAT)).toBe("Any text");
    clickAway();
    await waitForClosedEditor();
    expectNothingSent();

    press("Edit Student number");
    type("Question", "Matric number");
    clickAway();
    await waitForLabels(["Matric number"]);
    expect(sentPattern()).toBe("");
  });
});
