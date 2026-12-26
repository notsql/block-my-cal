import { ANSWER_FORMATS } from "@bmc/models/answer-pattern";
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetApi } from "../../../../../../api-fake";
import {
  motivation,
  STUDENT_PATTERN,
  studentNumber,
  withoutPattern,
} from "../../../../../../components/booking/form-fixture";
import { block, DETAILS, openForm, view } from "./form-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const placeholderOf = (label: string) =>
  within(block(DETAILS))
    .getByRole("textbox", {
      hidden: true,
      name: (name) => name.startsWith(label),
    })
    .getAttribute("placeholder");

describe("the type of answer, in a question's empty field", () => {
  beforeEach(() => {
    resetApi();
  });

  it.each([
    ["Name", "Short answer"],
    ["Email", "Email"],
  ])("is there for what is always asked (%s)", async (label, placeholder) => {
    await openForm([]);

    expect(placeholderOf(label)).toBe(placeholder);
  });

  it.each([
    [
      "a short answer",
      studentNumber(),
      "Short answer",
      "Short answer, optional",
    ],
    [
      "one from an older API",
      withoutPattern(studentNumber()),
      "Short answer",
      "Short answer, optional",
    ],
    ["a paragraph", motivation(), "Paragraph", "Paragraph, optional"],
    [
      "a format of its own",
      studentNumber({ pattern: STUDENT_PATTERN }),
      "Like A0000000A",
      "Short answer, like A0000000A, optional",
    ],
    ...ANSWER_FORMATS.map(
      ({ label, pattern }) =>
        [
          `the ${label} format`,
          studentNumber({ pattern }),
          label,
          `Short answer, ${label}, optional`,
        ] as const
    ),
  ] as const)(
    "names it, leaving the description as it was (%s)",
    async (_case, item, placeholder, description) => {
      await openForm([view(item)]);

      expect(placeholderOf(item.label)).toBe(placeholder);
      screen.getByRole("button", { description, name: `Edit ${item.label}` });
    }
  );
});
