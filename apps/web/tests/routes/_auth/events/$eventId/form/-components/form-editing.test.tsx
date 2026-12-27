import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, refusal, resetApi } from "../../../../../../api-fake";
import {
  aboutYou,
  driver,
  experience,
  motivation,
  STUDENT_PATTERN,
  studentNumber,
  year,
} from "../../../../../../components/booking/form-fixture";
import { getMessage } from "../../../../../../components/booking/message-queries";
import { guestText } from "../../../../../../components/booking/message-shape";
import { follows } from "../../../../../../components/booking/question-queries";
import {
  pickSelectOption,
  selectedOption,
} from "../../../../../../pick-select-option";
import { pressEnter } from "../../../../../../press-enter";
import {
  block,
  button,
  clickAway,
  DETAILS,
  EVENT_ID,
  editor,
  enter,
  field,
  isDisabled,
  openForm,
  press,
  textIn,
  type,
  view,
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

const OPTION = /^Option \d+$/u;
const REMOVE_OPTION = /^Remove option/u;
const TYPE_FIXED = "Guests have answered this, so its type can't change.";
const HINT = "Saves when you click away";
const ADD_FORMAT = "Add answer format";
const ADD_HELP = "Add help text";

const optionValues = () =>
  screen
    .queryAllByRole<HTMLInputElement>("textbox", { name: OPTION })
    .map(({ value }) => value);

const required = () => screen.getByRole("switch", { name: "Required" });

// In this order on the page, which Tab then follows.
const expectInOrder = (elements: HTMLElement[]) => {
  for (const [index, later] of elements.entries()) {
    const earlier = elements[index - 1];
    expect(earlier === undefined || follows(earlier, later)).toBe(true);
    expect(later.tabIndex).toBeLessThanOrEqual(0);
  }
};

const typeSelect = () => screen.getByRole("combobox", { name: "Type" });

const placeholders = () =>
  [...editor().querySelectorAll("[placeholder]")].map((input) =>
    input.getAttribute("placeholder")
  );

describe("editing the form in place", () => {
  beforeEach(() => {
    resetApi();
  });

  it("swaps a question for its form, and saves the changes", async () => {
    const { items } = await openForm([
      view(studentNumber({ description: "On your card." })),
      view(driver()),
    ]);

    press("Edit Student number");

    expect(field("Question")).toHaveProperty("value", "Student number");
    expect(field("Help text").tagName).toBe("TEXTAREA");
    expect(field("Help text")).toHaveProperty("value", "On your card.");
    expect(screen.queryByRole("button", { name: ADD_HELP })).toBeNull();
    expect(await selectedOption("Type")).toBe("Short answer");
    expect(required().getAttribute("aria-checked")).toBe("false");
    expect(optionValues()).toEqual([]);
    expect(
      screen.queryByRole("button", { name: "Edit Student number" })
    ).toBeNull();

    type("Question", "Matric number");
    type("Help text", "Line one\nLine two");
    fireEvent.click(required());
    await pickSelectOption("Type", "Paragraph");
    enter("Question");

    await waitForLabels(["Matric number", "Can you drive?"]);
    expect(screen.queryByRole("textbox", { name: "Question" })).toBeNull();
    expect(api("form.update")).toHaveBeenCalledOnce();
    expect(api("form.update").mock.calls[0]?.[0]).toMatchObject({
      description: "Line one\nLine two",
      eventId: EVENT_ID,
      itemId: studentNumber().id,
      kind: "long_text",
      label: "Matric number",
      required: true,
    });
    expect(items()[0]).toMatchObject({ label: "Matric number", options: [] });
    await waitForFocus(() => button("Edit Matric number"));
  });

  it("puts a question back when its changes are cancelled", async () => {
    await openForm([view(studentNumber())]);
    press("Edit Student number");
    type("Question", "Matric number");

    press("Cancel");

    await waitForLabels(["Student number"]);
    await waitForFocus(() => button("Edit Student number"));
    expect(api("form.update")).not.toHaveBeenCalled();
  });

  it("edits a section's title and description", async () => {
    await openForm([view(aboutYou()), view(motivation())]);
    press("Edit About you");
    expect(field("Section title")).toHaveProperty("value", "About you");
    expect(screen.queryByRole("combobox", { name: "Type" })).toBeNull();
    expect(screen.queryByRole("switch", { name: "Required" })).toBeNull();
    expect(textIn("Description")).toBe("");
    expect(screen.queryByRole("button", { name: ADD_HELP })).toBeNull();

    type("Section title", "Your studies");
    type("Description", "So we can place you.");
    enter("Section title");

    await waitFor(() => {
      getMessage("So we can place you.", block("Your studies"));
    });
    const sent = api("form.update").mock.calls[0]?.[0];
    expect(guestText(sent?.description ?? "")).toBe("So we can place you.");
    expect(sent).toMatchObject({
      eventId: EVENT_ID,
      itemId: aboutYou().id,
      kind: "section",
      label: "Your studies",
    });
    await waitForFocus(() => button("Edit Your studies"));
  });

  describe("adding", () => {
    it.each([
      [
        "the details",
        DETAILS,
        studentNumber().id,
        [
          "Student number",
          "Shoe size",
          "About you",
          "Why robotics?",
          "Experience",
        ],
      ],
      [
        "a section",
        "About you",
        motivation().id,
        [
          "Student number",
          "About you",
          "Why robotics?",
          "Shoe size",
          "Experience",
        ],
      ],
      [
        "an empty section",
        "Experience",
        experience().id,
        [
          "Student number",
          "About you",
          "Why robotics?",
          "Experience",
          "Shoe size",
        ],
      ],
    ])(
      "puts a question at the end of %s",
      async (_case, heading, afterId, expected) => {
        await openForm([
          view(studentNumber()),
          view(aboutYou()),
          view(motivation()),
          view(experience()),
        ]);

        press(`Add question to ${heading}`);

        await waitForFocus(() => field("Question"));
        within(block(heading)).getByRole("textbox", { name: "Question" });
        expect(field("Question")).toHaveProperty("value", "");
        expect(field("Help text")).toHaveProperty("value", "");
        expect(await selectedOption("Type")).toBe("Short answer");
        expect(api("form.create")).not.toHaveBeenCalled();

        type("Question", "Shoe size");
        enter("Question");

        await waitForLabels(expected);
        expect(api("form.create")).toHaveBeenCalledOnce();
        expect(api("form.create").mock.calls[0]?.[0]).toMatchObject({
          afterId,
          eventId: EVENT_ID,
          kind: "short_text",
          label: "Shoe size",
        });
        await waitForFocus(() => button("Edit Shoe size"));
      }
    );

    it("puts the first of the details before every section", async () => {
      await openForm([view(aboutYou()), view(motivation())]);

      press("Add question to Your details");
      type("Question", "Shoe size");
      press("Add question");

      await waitForLabels(["Shoe size", "About you", "Why robotics?"]);
      expect(api("form.create").mock.calls[0]?.[0]).toMatchObject({
        afterId: null,
      });
    });

    it("puts a section at the end of the page", async () => {
      await openForm([view(aboutYou()), view(motivation())]);

      press("Add section");
      await waitForFocus(() => field("Section title"));
      expect(api("form.create")).not.toHaveBeenCalled();
      type("Section title", "Logistics");
      enter("Section title");

      await waitForLabels(["About you", "Why robotics?", "Logistics"]);
      expect(api("form.create").mock.calls[0]?.[0]).toMatchObject({
        eventId: EVENT_ID,
        kind: "section",
        label: "Logistics",
      });
      await waitForFocus(() => button("Edit Logistics"));
    });

    it.each(["Add question to About you", "Add section"])(
      "adds nothing when cancelled (%s)",
      async (add) => {
        await openForm([view(aboutYou())]);
        press(add);

        press("Cancel");

        await waitForFocus(() => button(add));
        expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
        expect(api("form.create")).not.toHaveBeenCalled();
      }
    );
  });

  describe("a question's fields", () => {
    it("come in order, with a choice's options after Required", async () => {
      await openForm([view(year())]);
      press("Edit Year of study");

      expectInOrder([
        field("Question"),
        field("Help text"),
        typeSelect(),
        required(),
        field("Option 1"),
        field("Option 2"),
        field("Option 3"),
        button("Add option"),
        screen.getByText(HINT),
        button("Cancel"),
      ]);
      expect(screen.queryByRole("button", { name: ADD_FORMAT })).toBeNull();
    });

    it("come in order, with everything a short answer can have", async () => {
      await openForm([
        view(
          studentNumber({
            description: "On your card.",
            pattern: STUDENT_PATTERN,
          })
        ),
      ]);
      press("Edit Student number");

      expectInOrder([
        field("Question"),
        field("Help text"),
        typeSelect(),
        required(),
        screen.getByRole("combobox", { name: "Answer format" }),
        field("Regex"),
        field("Error message"),
        screen.getByText(HINT),
        button("Cancel"),
      ]);
      expect(screen.queryByRole("button", { name: ADD_FORMAT })).toBeNull();
    });

    it("say why a save failed before the last row", async () => {
      await openForm([view(studentNumber())]);
      api("form.update").mockRejectedValueOnce(
        refusal("NOT_FOUND", "[form] Question not found")
      );
      press("Edit Student number");
      type("Question", "Matric number");
      clickAway();

      const alert = await screen.findByText("Question not found");

      expectInOrder([
        required(),
        button(ADD_FORMAT),
        alert,
        screen.getByText(HINT),
        button("Cancel"),
      ]);
    });

    it("end with Cancel for a section too", async () => {
      await openForm([view(aboutYou())]);
      api("form.update").mockRejectedValueOnce(
        refusal("NOT_FOUND", "[form] Section not found")
      );
      press("Edit About you");
      type("Section title", "Your studies");
      clickAway();

      const alert = await screen.findByText("Section not found");

      expectInOrder([
        field("Section title"),
        field("Description"),
        alert,
        screen.getByText(HINT),
        button("Cancel"),
      ]);
      expect(screen.queryByRole("button", { name: ADD_FORMAT })).toBeNull();
      expect(screen.queryByRole("button", { name: ADD_HELP })).toBeNull();
    });

    it("end with Cancel, then Add question, for a new one", async () => {
      await openForm([]);
      api("form.create").mockRejectedValueOnce(
        refusal("NOT_FOUND", "[form] Event not found")
      );
      press("Add question to Your details");
      type("Question", "Shoe size");
      enter("Question");

      const alert = await screen.findByText("Event not found");

      expectInOrder([
        field("Question"),
        field("Help text"),
        typeSelect(),
        required(),
        button(ADD_FORMAT),
        alert,
        button("Cancel"),
        button("Add question"),
      ]);
    });

    it("end with Cancel, then Add section, for a new section", async () => {
      await openForm([]);
      api("form.create").mockRejectedValueOnce(
        refusal("NOT_FOUND", "[form] Event not found")
      );
      press("Add section");
      type("Section title", "Logistics");
      enter("Section title");

      const alert = await screen.findByText("Event not found");

      expectInOrder([
        field("Section title"),
        field("Description"),
        alert,
        button("Cancel"),
        button("Add section"),
      ]);
    });

    it.each([studentNumber, motivation, year, driver])(
      "always have the help text, even when empty (%#)",
      async (item) => {
        const { items } = await openForm([view(item({ description: "" }))]);
        press(`Edit ${item().label}`);

        // Opening it still starts at the question.
        await waitForFocus(() => field("Question"));
        expect(field("Help text")).toHaveProperty("value", "");
        expect(screen.queryByRole("button", { name: ADD_HELP })).toBeNull();

        type("Help text", "On your card.");
        clickAway();

        await waitFor(() => {
          expect(items()[0]?.description).toBe("On your card.");
        });
      }
    );

    it.each([
      [studentNumber, []],
      [motivation, []],
      [driver, []],
      [year, ["Option 1", "Option 2", "Option 3"]],
    ])(
      "have no stand-in for what guests answer with (%#)",
      async (item, options) => {
        await openForm([view(item())]);
        press(`Edit ${item().label}`);

        expect(
          editor().querySelector(
            "[inert], input:disabled, textarea:disabled, [role=radio]"
          )
        ).toBeNull();
        // Only the editor's own fields have one.
        expect(placeholders()).toEqual([
          "Question",
          "Help text (optional)",
          ...options,
        ]);
      }
    );
  });

  describe("options", () => {
    it("can be added, removed and left blank", async () => {
      const { items } = await openForm([view(year())]);
      press("Edit Year of study");
      expect(optionValues()).toEqual(["First", "Second", "Third"]);

      press("Remove option 1");
      expect(optionValues()).toEqual(["Second", "Third"]);

      press("Add option");
      expect(optionValues()).toEqual(["Second", "Third", ""]);
      await waitForFocus(() => field("Option 3"));
      expect(field("Option 3").getAttribute("placeholder")).toBe("Option 3");
      type("Option 3", "Fourth");
      press("Add option");
      type("Option 4", "   ");
      clickAway();

      await waitFor(() => {
        expect(items()[0]?.options).toEqual(["Second", "Third", "Fourth"]);
      });
    });

    it("cannot lose the last one", async () => {
      await openForm([view(year({ options: ["First", "Second"] }))]);
      press("Edit Year of study");

      press("Remove option 2");

      expect(optionValues()).toEqual(["First"]);
      expect(screen.queryByRole("button", { name: REMOVE_OPTION })).toBeNull();
    });

    it("adds one below on Enter, without saving", async () => {
      await openForm([view(year())]);
      press("Edit Year of study");

      pressEnter(field("Option 1") as HTMLInputElement);

      expect(optionValues()).toEqual(["First", "", "Second", "Third"]);
      expect(api("form.update")).not.toHaveBeenCalled();
    });

    it("are kept between the two choice types", async () => {
      const { items } = await openForm([view(year())]);
      press("Edit Year of study");

      await pickSelectOption("Type", "Choose several");
      expect(optionValues()).toEqual(["First", "Second", "Third"]);
      clickAway();

      await waitFor(() => {
        expect(items()[0]).toMatchObject({
          kind: "multi_choice",
          options: ["First", "Second", "Third"],
        });
      });
    });

    it("are dropped when another type is saved", async () => {
      const { items } = await openForm([view(year())]);
      press("Edit Year of study");

      await pickSelectOption("Type", "Yes or no");
      expect(optionValues()).toEqual([]);
      clickAway();

      await waitFor(() => {
        expect(items()[0]).toMatchObject({ kind: "yes_no", options: [] });
      });
    });

    it("can be given to a new question", async () => {
      const { items } = await openForm([]);
      press("Add question to Your details");
      type("Question", "Shirt size");

      await pickSelectOption("Type", "Choose one");
      type("Option 1", "Small");
      press("Add option");
      type("Option 2", "Large");
      press("Add question");

      await waitFor(() => {
        expect(items()[0]).toMatchObject({
          kind: "single_choice",
          label: "Shirt size",
          options: ["Small", "Large"],
        });
      });
    });
  });

  describe("letting guests write their own answer", () => {
    const OWN_ANSWER = "Let guests write their own answer";
    const queryOwn = () => screen.queryByRole("switch", { name: OWN_ANSWER });
    const own = () => screen.getByRole("switch", { name: OWN_ANSWER });
    const isOn = () => own().getAttribute("aria-checked") === "true";

    it("is offered only for choice questions", async () => {
      await openForm([view(studentNumber())]);
      press("Edit Student number");
      expect(queryOwn()).toBeNull();

      for (const kind of ["Choose one", "Choose several"]) {
        // biome-ignore lint/performance/noAwaitInLoops: one change after another.
        await pickSelectOption("Type", kind);
        expect(isOn()).toBe(false);
      }

      await pickSelectOption("Type", "Yes or no");
      expect(queryOwn()).toBeNull();
    });

    it("saves when switched on, and shows guests' Other option", async () => {
      const { items } = await openForm([view(year())]);
      expect(screen.queryByText("Other")).toBeNull();
      press("Edit Year of study");

      fireEvent.click(own());
      clickAway();

      await screen.findByText("Other");
      expect(items()[0]).toMatchObject({
        allowOther: true,
        options: ["First", "Second", "Third"],
      });
    });

    it("can be switched off", async () => {
      const { items } = await openForm([view(year({ allowOther: true }))]);
      press("Edit Year of study");
      expect(isOn()).toBe(true);

      fireEvent.click(own());
      clickAway();

      await waitFor(() => {
        expect(items()[0]).toMatchObject({ allowOther: false });
      });
    });

    it("stays on when something else is edited", async () => {
      const { items } = await openForm([view(year({ allowOther: true }))]);
      press("Edit Year of study");
      type("Question", "Year group");
      enter("Question");

      await waitForLabels(["Year group"]);
      expect(items()[0]).toMatchObject({
        allowOther: true,
        label: "Year group",
      });
    });

    it("is dropped with the options when another type is saved", async () => {
      const { items } = await openForm([view(year({ allowOther: true }))]);
      press("Edit Year of study");
      expect(isOn()).toBe(true);

      await pickSelectOption("Type", "Paragraph");
      clickAway();

      await waitFor(() => {
        expect(items()[0]).toMatchObject({
          allowOther: false,
          kind: "long_text",
          options: [],
        });
      });
    });
  });

  describe("checks", () => {
    it.each([
      ["Edit Student number", "Question"],
      ["Edit About you", "Section title"],
    ])("a missing title (%s)", async (edit, name) => {
      await openForm([view(studentNumber()), view(aboutYou())]);
      press(edit);
      type(name, "  ");

      clickAway();

      await screen.findByText("Enter a question or title");
      expect(field(name).getAttribute("aria-invalid")).toBe("true");
      expect(api("form.update")).not.toHaveBeenCalled();

      type(name, "Matric number");
      clickAway();
      await waitFor(() => {
        expect(api("form.update")).toHaveBeenCalledOnce();
      });
    });

    it.each([
      ["no options", ["  ", ""], "Add at least one option"],
      [
        "the same option twice",
        ["Yes", "Yes "],
        "Each option must be different",
      ],
    ])(
      "a choice with %s",
      async (_case, [first = "", second = ""], message) => {
        await openForm([view(year({ options: ["First", "Second"] }))]);
        press("Edit Year of study");
        type("Option 1", first);
        type("Option 2", second);

        clickAway();

        await screen.findByText(message);
        expect(api("form.update")).not.toHaveBeenCalled();
      }
    );
  });

  it("fixes the type of a question guests have answered", async () => {
    await openForm([view(year(), 1), view(driver())]);

    press("Edit Year of study");
    screen.getByText(TYPE_FIXED);
    expect(isDisabled(screen.getByRole("combobox", { name: "Type" }))).toBe(
      true
    );
    expect(optionValues()).toEqual(["First", "Second", "Third"]);

    press("Cancel");
    press("Edit Can you drive?");
    expect(screen.queryByText(TYPE_FIXED)).toBeNull();
    expect(isDisabled(screen.getByRole("combobox", { name: "Type" }))).toBe(
      false
    );
  });
});
