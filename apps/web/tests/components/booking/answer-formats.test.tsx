import { ANSWER_FORMATS } from "@bmc/models/answer-pattern";
import type { FormItem } from "@bmc/models/form-item";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { answerErrors } from "@/components/booking/form-answers";
import { QuestionFields } from "@/components/booking/question-fields";

import { STUDENT_PATTERN, studentNumber, withoutPattern } from "./form-fixture";
import { question } from "./question-queries";

const renderField = (item: FormItem): HTMLElement => {
  render(
    <QuestionFields
      answers={{}}
      errors={{}}
      items={[item]}
      onChange={vi.fn()}
    />
  );

  return question("textbox", item.label);
};

describe("a short answer with a ready-made format", () => {
  it.each([
    ["Email", "email"],
    ["Phone number", "tel"],
    ["Number", "numeric"],
    ["Link", "url"],
  ])("brings up the right keyboard for %s", (label, inputMode) => {
    const pattern = ANSWER_FORMATS.find(
      (format) => format.label === label
    )?.pattern;

    const field = renderField(studentNumber({ pattern }));

    expect(field.getAttribute("inputmode")).toBe(inputMode);
    expect(field.getAttribute("type")).toBe("text");
  });

  it.each([
    ["any text", studentNumber()],
    ["a custom format", studentNumber({ pattern: STUDENT_PATTERN })],
    ["no format from an older API", withoutPattern(studentNumber())],
  ])("keeps the usual keyboard for %s", (_case, item) => {
    const field = renderField(item);

    expect([null, "text"]).toContain(field.getAttribute("inputmode"));
    expect(field.getAttribute("type")).toBe("text");
  });

  it.each(ANSWER_FORMATS)(
    "says what $label should be",
    ({ message, pattern }) => {
      const item = studentNumber({ pattern });

      expect(answerErrors([item], { [item.id]: "Not this" })).toEqual({
        [item.id]: message,
      });
    }
  );
});
