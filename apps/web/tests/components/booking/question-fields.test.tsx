import type { AnswerValue, FormItem } from "@bmc/models/form-item";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { QuestionField } from "@/components/booking/question-field";
import { QuestionFields } from "@/components/booking/question-fields";

import { diet, driver, motivation, studentNumber, year } from "./form-fixture";
import {
  descriptions,
  isChecked,
  isInvalid,
  isRequired,
  keepsLineBreaks,
  question,
} from "./question-queries";

const CLEAR_ANSWER = /^Clear answer/u;

const renderFields = (
  items: FormItem[],
  {
    answers = {},
    errors = {},
  }: {
    answers?: Record<string, AnswerValue>;
    errors?: Record<string, string>;
  } = {}
) => {
  const onChange = vi.fn();
  render(
    <QuestionFields
      answers={answers}
      errors={errors}
      items={items}
      onChange={onChange}
    />
  );

  return onChange;
};

const EVERY_KIND = [
  { item: studentNumber(), role: "textbox" },
  { item: motivation(), role: "textbox" },
  { item: year(), role: "radiogroup" },
  { item: diet(), role: "group" },
  { item: driver(), role: "radiogroup" },
] as const;

describe("QuestionFields", () => {
  it.each([
    ["short", studentNumber()],
    ["long", motivation()],
  ])(
    "shows the placeholder given, or none for an answer without a format (%s)",
    (_kind, item) => {
      const { unmount } = render(
        <QuestionField
          error={undefined}
          item={item}
          onChange={vi.fn()}
          placeholder="Type of answer"
          value={undefined}
        />
      );
      expect(question("textbox", item.label)).toHaveProperty(
        "placeholder",
        "Type of answer"
      );
      unmount();

      renderFields([item]);
      expect(question("textbox", item.label)).toHaveProperty("placeholder", "");
    }
  );

  it("asks for short text on one line and long text on several", () => {
    const onChange = renderFields([studentNumber(), motivation()], {
      answers: { [studentNumber().id]: "A01", [motivation().id]: "I like" },
    });
    const short = question("textbox", "Student number");
    const long = question("textbox", "Why robotics?");

    expect(short.tagName).toBe("INPUT");
    expect(short).toHaveProperty("value", "A01");
    expect(long.tagName).toBe("TEXTAREA");
    expect(long).toHaveProperty("value", "I like");

    fireEvent.change(short, { target: { value: "A012" } });
    fireEvent.change(long, { target: { value: "I like\nrobots" } });

    expect(onChange.mock.calls).toEqual([
      [studentNumber().id, "A012"],
      [motivation().id, "I like\nrobots"],
    ]);
  });

  it("offers one of a single choice's options", () => {
    const onChange = renderFields([year()], {
      answers: { [year().id]: "First" },
    });
    const radios = within(question("radiogroup", "Year of study"));

    expect(radios.getAllByRole("radio")).toHaveLength(3);
    expect(isChecked(radios.getByRole("radio", { name: "First" }))).toBe(true);
    expect(isChecked(radios.getByRole("radio", { name: "Second" }))).toBe(
      false
    );

    fireEvent.click(radios.getByRole("radio", { name: "Second" }));

    expect(onChange.mock.calls).toEqual([[year().id, "Second"]]);
  });

  it("offers several of a multi choice's options", () => {
    const onChange = renderFields([diet()], {
      answers: { [diet().id]: ["Vegan", "Halal"] },
    });
    const boxes = within(question("group", "Dietary needs"));

    expect(boxes.getAllByRole("checkbox").map(isChecked)).toEqual([
      true,
      true,
      false,
    ]);

    fireEvent.click(boxes.getByRole("checkbox", { name: "No nuts" }));
    fireEvent.click(boxes.getByRole("checkbox", { name: "Vegan" }));

    // Controlled: the second change starts from the same answers as the first.
    const [added, removed] = onChange.mock.calls;
    expect(added?.[0]).toBe(diet().id);
    expect(new Set(added?.[1])).toEqual(new Set(["Vegan", "Halal", "No nuts"]));
    expect(removed).toEqual([diet().id, ["Halal"]]);
  });

  it.each([
    ["Yes", true],
    ["No", false],
  ])("answers a yes or no question with %s", (name, value) => {
    const onChange = renderFields([driver()], {
      answers: { [driver().id]: !value },
    });
    const radios = within(question("radiogroup", "Can you drive?"));
    const radio = radios.getByRole("radio", { name });

    expect(radios.getAllByRole("radio")).toHaveLength(2);
    expect(isChecked(radio)).toBe(false);

    fireEvent.click(radio);

    expect(onChange.mock.calls).toEqual([[driver().id, value]]);
  });

  it("shows No as answered, not as blank", () => {
    renderFields([driver()], { answers: { [driver().id]: false } });

    expect(isChecked(screen.getByRole("radio", { name: "No" }))).toBe(true);
    expect(isChecked(screen.getByRole("radio", { name: "Yes" }))).toBe(false);
  });

  it.each(EVERY_KIND)(
    "ties help text to a $item.kind question, keeping its line breaks",
    ({ item, role }) => {
      renderFields([{ ...item, description: "First line\nSecond line" }]);

      const help = descriptions(question(role, item.label)).find(
        ({ textContent }) => textContent === "First line\nSecond line"
      );

      expect(help).toBeDefined();
      expect(help && keepsLineBreaks(help)).toBe(true);
    }
  );

  it.each(EVERY_KIND)(
    "says when a $item.kind question is optional",
    ({ item, role }) => {
      renderFields([item]);

      question(role, item.label);
      screen.getByText("(optional)", { exact: false });
    }
  );

  it.each(EVERY_KIND)(
    "does not call a required $item.kind question optional",
    ({ item, role }) => {
      renderFields([{ ...item, required: true }]);

      question(role, item.label);
      expect(screen.queryByText("(optional)", { exact: false })).toBeNull();
    }
  );

  it("leaves a required group of checkboxes without the attribute", () => {
    renderFields([diet({ required: true })]);

    expect(
      question("group", "Dietary needs").hasAttribute("aria-required")
    ).toBe(false);
  });

  it.each(EVERY_KIND.filter(({ role }) => role !== "group"))(
    "marks only a required $item.kind control as required",
    ({ item, role }) => {
      const other = { ...item, id: "itm_other", label: "Another" };
      renderFields([{ ...item, required: true }, other]);

      expect(isRequired(question(role, item.label))).toBe(true);
      expect(isRequired(question(role, "Another"))).toBe(false);
    }
  );

  it.each([
    { item: year(), answer: "First" },
    { item: driver(), answer: false },
  ])("can unset an optional $item.kind answer", ({ answer, item }) => {
    const onChange = renderFields([item], { answers: { [item.id]: answer } });
    const clear = screen.getByRole("button", {
      name: `Clear answer to ${item.label}`,
    });
    expect(clear.textContent).toContain("Clear answer");

    fireEvent.click(clear);

    expect(onChange.mock.calls).toEqual([[item.id, undefined]]);
  });

  it("offers to clear only answered, optional radio questions", () => {
    renderFields(
      [
        year({ required: true }),
        driver(),
        studentNumber(),
        diet(),
        year({ id: "itm_other", label: "Year you started" }),
      ],
      {
        answers: {
          [year().id]: "First",
          [studentNumber().id]: "A01",
          [diet().id]: ["Vegan"],
          itm_other: "First",
        },
      }
    );

    expect(screen.getAllByRole("button", { name: CLEAR_ANSWER })).toHaveLength(
      1
    );
    screen.getByRole("button", { name: "Clear answer to Year you started" });
  });

  it.each(EVERY_KIND)(
    "shows the error of a $item.kind question and marks it invalid",
    ({ item, role }) => {
      const other = { ...item, id: "itm_other", label: "Another" };
      renderFields([item, other], {
        errors: { [item.id]: "Answer this question" },
      });

      expect(screen.getByRole("alert").textContent).toBe(
        "Answer this question"
      );
      expect(isInvalid(question(role, item.label))).toBe(true);
      expect(isInvalid(question(role, "Another"))).toBe(false);
    }
  );
});
