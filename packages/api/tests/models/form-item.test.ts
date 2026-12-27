import { FormItemKind, formItemSchema } from "@bmc/models/form-item";
import { describe, expect, it } from "vitest";

const TEXT = { kind: "short_text", label: "Year of study" } as const;
const CHOICE = { kind: "single_choice", label: "Shirt size" } as const;

const PATTERN = String.raw`^[A-Za-z]\d{7}[A-Za-z]$`;

const optionsOf = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => `Option ${index}`);

const accepts = (item: unknown): boolean =>
  formItemSchema.safeParse(item).success;

describe("FormItemKind", () => {
  it("has a section and five kinds of question", () => {
    expect(FormItemKind).toEqual({
      Section: "section",
      ShortText: "short_text",
      LongText: "long_text",
      SingleChoice: "single_choice",
      MultiChoice: "multi_choice",
      YesNo: "yes_no",
    });
  });
});

describe("formItemSchema", () => {
  const issuesWith = (item: unknown) =>
    formItemSchema
      .safeParse(item)
      .error?.issues.map(({ message, path }) => ({ message, path }));

  it("fills in what is left out", () => {
    expect(formItemSchema.parse(TEXT)).toEqual({
      kind: "short_text",
      label: "Year of study",
      description: "",
      options: [],
      pattern: "",
      patternMessage: "",
      allowOther: false,
      required: false,
    });
  });

  it("trims the label, description and options", () => {
    expect(
      formItemSchema.parse({
        kind: "multi_choice",
        label: "  Diet ",
        description: " Tick all that apply  ",
        options: [" Halal ", "Vegan  "],
        required: true,
      })
    ).toEqual({
      kind: "multi_choice",
      label: "Diet",
      description: "Tick all that apply",
      options: ["Halal", "Vegan"],
      pattern: "",
      patternMessage: "",
      allowOther: false,
      required: true,
    });
  });

  it.each([
    ["a label of 500 characters", { ...TEXT, label: "a".repeat(500) }],
    [
      "a description of 2000 characters",
      { ...TEXT, description: "a".repeat(2000) },
    ],
    ["an option of 200 characters", { ...CHOICE, options: ["a".repeat(200)] }],
    ["100 options", { ...CHOICE, options: optionsOf(100) }],
    ["a section", { kind: "section", label: "About you" }],
    ["a required yes/no question", { ...TEXT, kind: "yes_no", required: true }],
  ])("accepts %s", (_case, item) => {
    expect(accepts(item)).toBe(true);
  });

  it("keeps a short answer's format", () => {
    expect(formItemSchema.parse({ ...TEXT, pattern: PATTERN }).pattern).toBe(
      PATTERN
    );
  });

  it.each(["single_choice", "multi_choice"])(
    "lets a %s question take other answers",
    (kind) => {
      expect(
        formItemSchema.parse({
          ...CHOICE,
          kind,
          options: ["Small"],
          allowOther: true,
        }).allowOther
      ).toBe(true);
    }
  );

  it.each(["section", "short_text", "long_text", "yes_no"])(
    "refuses other answers on %s",
    (kind) => {
      expect(issuesWith({ ...TEXT, kind, allowOther: true })).toEqual([
        {
          message: "Only choice questions can allow other answers",
          path: ["allowOther"],
        },
      ]);
    }
  );

  it.each(["(a+)+$", "["])(
    "refuses a format that is slow or broken (%s)",
    (pattern) => {
      expect(issuesWith({ ...TEXT, pattern })).toMatchObject([
        { path: ["pattern"] },
      ]);
    }
  );

  it.each([
    { ...TEXT, kind: "long_text" },
    { ...TEXT, kind: "yes_no" },
    { ...TEXT, kind: "section" },
    { ...CHOICE, options: ["Small"] },
    { ...CHOICE, kind: "multi_choice", options: ["Small"] },
  ])("refuses a format on $kind", (item) => {
    expect(issuesWith({ ...item, pattern: PATTERN })).toEqual([
      { message: "Only short answers have a format", path: ["pattern"] },
    ]);
    expect(accepts({ ...item, pattern: "" })).toBe(true);
  });

  it.each([
    ["an unknown kind", { ...TEXT, kind: "file" }],
    ["a blank label", { ...TEXT, label: "  " }],
    ["a label over 500 characters", { ...TEXT, label: "a".repeat(501) }],
    [
      "a description over 2000 characters",
      { ...TEXT, description: "a".repeat(2001) },
    ],
    ["a blank option", { ...CHOICE, options: ["Small", " "] }],
    [
      "an option over 200 characters",
      { ...CHOICE, options: ["a".repeat(201)] },
    ],
    ["over 100 options", { ...CHOICE, options: optionsOf(101) }],
    [
      "options that are the same once trimmed",
      { ...CHOICE, options: ["Small", " Small "] },
    ],
    ["a single choice without options", CHOICE],
    [
      "a multiple choice without options",
      { ...CHOICE, kind: "multi_choice", options: [] },
    ],
    ["a short text with options", { ...TEXT, options: ["Small"] }],
    [
      "a long text with options",
      { ...TEXT, kind: "long_text", options: ["Small"] },
    ],
    ["a yes/no with options", { ...TEXT, kind: "yes_no", options: ["Yes"] }],
    ["a section with options", { ...TEXT, kind: "section", options: ["Yes"] }],
    ["a required section", { ...TEXT, kind: "section", required: true }],
  ])("rejects %s", (_case, item) => {
    expect(accepts(item)).toBe(false);
  });
});
