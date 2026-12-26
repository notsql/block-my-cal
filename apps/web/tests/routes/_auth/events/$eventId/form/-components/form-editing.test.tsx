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
import { follows } from "../../../../../../components/booking/question-queries";
import {
  pickSelectOption,
  selectedOption,
} from "../../../../../../pick-select-option";
import { pressEnter } from "../../../../../../press-enter";
import { visibleText } from "../../../../../../visible-text";
import {
  block,
  button,
  clickAway,
  DETAILS,
  EVENT_ID,
  enter,
  field,
  openForm,
  press,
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
const ADD_EXTRA = /^Add (?:answer format|help text)$/u;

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

const isDisabled = (control: HTMLElement) =>
  control.hasAttribute("disabled") ||
  control.getAttribute("aria-disabled") === "true";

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
    expect(field("Help text")).toHaveProperty("value", "On your card.");
    expect(screen.queryByRole("button", { name: "Add help text" })).toBeNull();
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
    expect(field("Description")).toHaveProperty("value", "");
    expect(screen.queryByRole("button", { name: "Add help text" })).toBeNull();

    type("Section title", "Your studies");
    type("Description", "So we can place you.");
    enter("Section title");

    await waitFor(() => {
      within(block("Your studies")).getByText("So we can place you.");
    });
    expect(api("form.update").mock.calls[0]?.[0]).toMatchObject({
      description: "So we can place you.",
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
        button("Add help text");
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
      clickAway();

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
    it("come in order, with the choices' options after the type", async () => {
      await openForm([view(year())]);
      press("Edit Year of study");

      expectInOrder([
        field("Question"),
        screen.getByRole("combobox", { name: "Type" }),
        field("Option 1"),
        button("Add option"),
        button("Add help text"),
        required(),
        screen.getByText("Saves when you click away"),
        button("Cancel"),
      ]);
      expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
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
        screen.getByRole("combobox", { name: "Type" }),
        screen.getByRole("combobox", { name: "Answer format" }),
        field("Example answer"),
        field("Help text"),
        required(),
        screen.getByText("Saves when you click away"),
        button("Cancel"),
      ]);
      expect(screen.queryByRole("button", { name: ADD_EXTRA })).toBeNull();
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
        button("Add help text"),
        alert,
        required(),
        screen.getByText("Saves when you click away"),
        button("Cancel"),
      ]);
    });

    it("end with Cancel for a section too", async () => {
      await openForm([view(aboutYou())]);
      press("Edit About you");

      expectInOrder([
        field("Section title"),
        field("Description"),
        screen.getByText("Saves when you click away"),
        button("Cancel"),
      ]);
      expect(screen.queryByRole("button", { name: ADD_EXTRA })).toBeNull();
    });

    it("leave out the help text until it is asked for", async () => {
      const { items } = await openForm([view(studentNumber())]);
      press("Edit Student number");
      expect(screen.queryByRole("textbox", { name: "Help text" })).toBeNull();

      press("Add help text");

      await waitForFocus(() => field("Help text"));
      expect(
        screen.queryByRole("button", { name: "Add help text" })
      ).toBeNull();
      type("Help text", "On your card.");
      clickAway();

      await waitFor(() => {
        expect(items()[0]?.description).toBe("On your card.");
      });
    });

    it("offer help text below, and take it in place", async () => {
      await openForm([view(studentNumber())]);
      press("Edit Student number");
      expect(visibleText(button("Add help text"))).toBe("Help text");
      expect(button("Add help text").querySelector("svg")).not.toBeNull();

      press("Add help text");

      expectInOrder([
        screen.getByRole("combobox", { name: "Type" }),
        field("Help text"),
        button("Add answer format"),
        required(),
      ]);
    });

    it.each([studentNumber, motivation, driver])(
      "have no stand-in for what guests answer with (%#)",
      async (item) => {
        await openForm([view(item())]);
        press(`Edit ${item().label}`);

        field("Question");
        const editor = document.querySelector("#item-form");
        expect(
          editor?.querySelector(
            "[inert], [placeholder], input:disabled, textarea:disabled, [role=radio]"
          )
        ).toBeNull();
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
      clickAway();

      await waitFor(() => {
        expect(items()[0]).toMatchObject({
          kind: "single_choice",
          label: "Shirt size",
          options: ["Small", "Large"],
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
