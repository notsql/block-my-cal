import { fitOptions, fitText } from "@bmc/models/imported-form";
import { describe, expect, it } from "vitest";

describe("fitText", () => {
  it.each([
    ["trims it", "  Year ", 10, "Year"],
    ["cuts it once trimmed", "  abcdef", 4, "abcd"],
    ["leaves no space where it was cut", "abc def", 4, "abc"],
    ["never cuts an emoji in half", "abc😀", 4, "abc"],
    ["keeps an emoji that just fits", "ab😀c", 4, "ab😀"],
  ])("%s", (_case, text, max, expected) => {
    expect(fitText(text, max)).toBe(expected);
  });
});

describe("fitOptions", () => {
  it("trims and cuts options, then drops blanks and repeats", () => {
    const long = "a".repeat(200);

    expect(
      fitOptions([" Red ", "", "  ", "Red", `${long}1`, `${long}2`])
    ).toEqual(["Red", long]);
  });

  it("keeps the first 100", () => {
    const wanted = Array.from({ length: 101 }, (_, index) => `o${index}`);

    expect(fitOptions(["o0", "", ...wanted])).toEqual(wanted.slice(0, 100));
  });
});
