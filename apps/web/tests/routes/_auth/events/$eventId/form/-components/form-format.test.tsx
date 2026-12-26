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
import {
  button,
  clickAway,
  enter,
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

const FORMAT = "Answer format";
const EXAMPLE = "Example answer";
const HELP =
  "Letters stand for any letter and digits for any digit, like A0000000A.";
const BAD_EXAMPLE =
  "Enter an example using letters, digits, spaces and - / . _ #";
const PRESETS = ["Email", "Phone number", "Number", "Link"];

const patternOf = (label: string) =>
  ANSWER_FORMATS.find((format) => format.label === label)?.pattern;

const queryFormat = () => screen.queryByRole("combobox", { name: FORMAT });

const queryExample = () => screen.queryByRole("textbox", { name: EXAMPLE });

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

const sentPattern = () => api("form.update").mock.calls[0]?.[0].pattern;

describe("a short answer's format", () => {
  beforeEach(() => {
    resetApi();
  });

  it("starts as any text, after the answer box", async () => {
    await openForm([]);
    press("Add question to Your details");

    expect(await selectedOption(FORMAT)).toBe("Any text");
    const select = screen.getByRole("combobox", { name: FORMAT });
    const box = screen.getByPlaceholderText("Guests type a short answer here");
    expect(follows(box, select)).toBe(true);
    expect(follows(select, button("Add help text"))).toBe(true);
    expect(queryExample()).toBeNull();

    click(select);
    const list = await screen.findByRole("listbox");
    expect(
      within(list)
        .getAllByRole("option")
        .map(({ textContent }) => textContent)
    ).toEqual(["Any text", ...PRESETS, "Custom"]);
  });

  it("is offered for no other type", async () => {
    await openForm([view(motivation()), view(year()), view(driver())]);

    for (const label of ["Why robotics?", "Year of study", "Can you drive?"]) {
      press(`Edit ${label}`);
      expect(field("Question")).toHaveProperty("value", label);
      expect(queryFormat()).toBeNull();
      press("Cancel");
    }

    press("Edit Why robotics?");
    await pick("Type", "Short answer");
    expect(await selectedOption(FORMAT)).toBe("Any text");
  });

  it.each(PRESETS)("saves %s, and shows it again", async (label) => {
    await openStudentNumber();

    await pick(FORMAT, label);
    // Picking it is not a click away.
    expectNothingSent();
    expect(await selectedOption(FORMAT)).toBe(label);
    expect(queryExample()).toBeNull();
    clickAway();

    await waitForClosedEditor();
    expect(sentPattern()).toBe(patternOf(label));
    press("Edit Student number");
    expect(await selectedOption(FORMAT)).toBe(label);
  });

  it("can go back to any text", async () => {
    await openStudentNumber(STUDENT_PATTERN);

    await pick(FORMAT, "Any text");
    expect(queryExample()).toBeNull();
    clickAway();

    await waitForClosedEditor();
    expect(sentPattern()).toBe("");
  });

  describe("made from an example", () => {
    it("is typed in a field of its own, which takes focus", async () => {
      const { items } = await openStudentNumber(patternOf("Email"));

      await pick(FORMAT, "Custom");

      await waitForFocus(() => field(EXAMPLE));
      screen.getByRole("textbox", { description: HELP, name: EXAMPLE });
      expect(field(EXAMPLE)).toHaveProperty("value", "");
      expect(
        follows(screen.getByRole("combobox", { name: FORMAT }), field(EXAMPLE))
      ).toBe(true);

      type(EXAMPLE, "B1234567C");
      clickAway();

      await waitForClosedEditor();
      expect(sentPattern()).toBe(STUDENT_PATTERN);
      expect(items()[0]?.pattern).toBe(STUDENT_PATTERN);
    });

    it("is shown as its example, and left alone when unchanged", async () => {
      await openStudentNumber(STUDENT_PATTERN);

      expect(await selectedOption(FORMAT)).toBe("Custom");
      expect(field(EXAMPLE)).toHaveProperty("value", "A0000000A");
      // Opening it still starts at the question.
      await waitForFocus(() => field("Question"));

      clickAway();
      await waitForClosedEditor();
      expectNothingSent();
    });

    it("saves on Enter, as the question does", async () => {
      await openStudentNumber();
      await pick(FORMAT, "Custom");
      type(EXAMPLE, "A0000000A");

      enter(EXAMPLE);

      await waitForFocus(() => button("Edit Student number"));
      expect(sentPattern()).toBe(STUDENT_PATTERN);
    });

    it.each([
      ["nothing typed", "", clickAway],
      ["only spaces", "  ", clickAway],
      ["other characters", "(65) 0000", clickAway],
      ["too many characters", "0".repeat(51), clickAway],
      ["nothing typed, on Enter", "", () => enter(EXAMPLE)],
    ])("is refused with %s", async (_case, example, leave) => {
      await openStudentNumber();
      await pick(FORMAT, "Custom");
      if (example !== "") {
        type(EXAMPLE, example);
      }

      leave();

      await screen.findByText(BAD_EXAMPLE);
      expect(field(EXAMPLE).getAttribute("aria-invalid")).toBe("true");
      await waitForFocus(() => field(EXAMPLE));
      expectNothingSent();

      type(EXAMPLE, "A0000000A");
      clickAway();
      await waitForClosedEditor();
      expect(sentPattern()).toBe(STUDENT_PATTERN);
    });
  });

  it("goes when the type changes, even an unfinished one", async () => {
    await openStudentNumber(patternOf("Email"));
    await pick(FORMAT, "Custom");
    type(EXAMPLE, "(");

    await pick("Type", "Paragraph");
    expect(queryFormat()).toBeNull();
    expect(queryExample()).toBeNull();
    clickAway();

    await waitForClosedEditor();
    expect(api("form.update").mock.calls[0]?.[0]).toMatchObject({
      kind: "long_text",
      pattern: "",
    });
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
      view(studentNumber({ pattern: STUDENT_PATTERN })),
    ]);

    await pickAction("Question actions, Student number", "Duplicate");

    await waitForLabels(["Student number", "Student number"]);
    expect(api("form.create").mock.calls[0]?.[0]).toMatchObject({
      pattern: STUDENT_PATTERN,
    });
    expect(items()[1]?.pattern).toBe(STUDENT_PATTERN);
  });

  it("is any text when an older API sends none", async () => {
    await openForm([withoutPattern(view(studentNumber()))]);
    screen.getByRole("button", {
      description: "Short answer, optional",
      name: "Edit Student number",
    });

    press("Edit Student number");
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
