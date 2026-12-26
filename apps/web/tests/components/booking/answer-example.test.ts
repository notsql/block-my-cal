import { ANSWER_FORMATS } from "@bmc/models/answer-pattern";
import { describe, expect, it } from "vitest";

import { answerExample } from "@/components/booking/answer-example";

import {
  aboutYou,
  diet,
  driver,
  motivation,
  STUDENT_PATTERN,
  studentNumber,
  withoutPattern,
  year,
} from "./form-fixture";

const patternOf = (label: string) =>
  ANSWER_FORMATS.find((format) => format.label === label)?.pattern;

describe("answerExample", () => {
  it.each([
    ["Email", patternOf("Email"), "name@example.com"],
    ["Link", patternOf("Link"), "https://example.com"],
    ["a custom format", STUDENT_PATTERN, "Like A0000000A"],
  ])("shows what fits %s", (_case, pattern, example) => {
    expect(answerExample(studentNumber({ pattern }))).toBe(example);
  });

  it.each([
    ["a number", studentNumber({ pattern: patternOf("Number") })],
    ["a phone number", studentNumber({ pattern: patternOf("Phone number") })],
    ["any short text", studentNumber()],
    ["a short text from an older API", withoutPattern(studentNumber())],
    ["a format no example gives", studentNumber({ pattern: "^(?:a|b)$" })],
    ["a paragraph", motivation()],
    ["a single choice", year()],
    ["a multi choice", diet()],
    ["a yes or no question", driver()],
    ["a section", aboutYou()],
  ])("has none for %s", (_case, item) => {
    expect(answerExample(item)).toBeUndefined();
  });
});
