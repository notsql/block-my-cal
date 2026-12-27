import { formMessageSchema } from "@bmc/models/event";
import { formItemSchema } from "@bmc/models/form-item";
import { describe, expect, it } from "vitest";

import { toImportedForm } from "../../../src/lib/microsoft-form/map";
import {
  choices,
  microsoftForm,
  microsoftQuestion,
  microsoftSection,
} from "../../helpers/microsoft-form";

const UNSUPPORTED = "This question type isn't supported";
const NO_OPTIONS = "It has no options";

const importQuestions = (...questions: object[]) =>
  toImportedForm(microsoftForm(questions));

const itemOf = (question: object) => {
  const { items, skipped } = importQuestions(question);

  expect(skipped).toEqual([]);
  expect(items).toHaveLength(1);

  return items[0];
};

const optionsOf = (info: object) =>
  itemOf(microsoftQuestion("Choice", "Pick", info))?.options;

const labelsOf = (rows: { label: string }[]) => rows.map(({ label }) => label);

const numbers = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => String(from + index));

const COLUMNS = [
  { id: 1, order: 3, displayText: "Bad" },
  { id: 2, order: 1, displayText: "Good" },
  { id: 3, order: 2, displayText: "Fine" },
];

const group = (title: string | null, rest: object = {}) =>
  microsoftQuestion(
    "MatrixChoiceGroup",
    title,
    {},
    { id: "g1", order: 10, choices: COLUMNS, ...rest }
  );

const row = (title: string | null, order: number, rest: object = {}) =>
  microsoftQuestion("MatrixChoice", title, null, {
    id: `m${order}`,
    order,
    groupId: "g1",
    ...rest,
  });

describe("toImportedForm", () => {
  describe("each kind of question", () => {
    it.each<[string, string, object, object]>([
      ["a short text", "TextField", { Multiline: false }, {}],
      ["a text that does not say its length", "TextField", {}, {}],
      ["a long text", "TextField", { Multiline: true }, { kind: "long_text" }],
      ["a date", "DateTime", { Date: true, Time: false }, {}],
      [
        "a choice of one",
        "Choice",
        { ...choices("S", "M"), ChoiceType: 1, AllowOtherAnswer: false },
        { kind: "single_choice", options: ["S", "M"] },
      ],
      [
        "a choice that does not say how many",
        "Choice",
        choices("S", "M"),
        { kind: "single_choice", options: ["S", "M"] },
      ],
      [
        "a choice of several",
        "Choice",
        { ...choices("S", "M"), ChoiceType: 2 },
        { kind: "multi_choice", options: ["S", "M"] },
      ],
      [
        "a rating",
        "Rating",
        {
          Length: 5,
          RatingShape: "Star",
          LeftDescription: "",
          RightDescription: "",
        },
        { kind: "single_choice", options: numbers(1, 5) },
      ],
      [
        "a rating with both ends described",
        "Rating",
        { Length: 3, LeftDescription: "Poor", RightDescription: "Great" },
        { kind: "single_choice", options: ["1 (Poor)", "2", "3 (Great)"] },
      ],
      [
        "a rating with one end described",
        "Rating",
        { Length: 3, LeftDescription: null, RightDescription: "Great" },
        { kind: "single_choice", options: ["1", "2", "3 (Great)"] },
      ],
      [
        "a net promoter score",
        "NPS",
        {
          LeftDescription: "Not at all likely",
          RightDescription: "Extremely likely",
        },
        {
          kind: "single_choice",
          options: [
            "0 (Not at all likely)",
            ...numbers(1, 9),
            "10 (Extremely likely)",
          ],
        },
      ],
      [
        "a net promoter score without descriptions",
        "NPS",
        {},
        { kind: "single_choice", options: numbers(0, 10) },
      ],
    ])("turns %s into a notcal question", (_case, type, info, expected) => {
      expect(itemOf(microsoftQuestion(type, "Tell us", info))).toEqual({
        description: "",
        kind: "short_text",
        label: "Tell us",
        options: [],
        pattern: "",
        patternMessage: "",
        allowOther: false,
        required: false,
        ...expected,
      });
    });

    it("keeps the subtitle and whether an answer is required", () => {
      expect(
        itemOf(
          microsoftQuestion(
            "TextField",
            "Year",
            {},
            { required: true, subtitle: "Of study" }
          )
        )
      ).toMatchObject({ description: "Of study", required: true });
    });

    it("never gives a rating more options than a question can have", () => {
      expect(
        itemOf(microsoftQuestion("Rating", "Rate", { Length: 1_000_000_000 }))
          ?.options
      ).toEqual(numbers(1, 100));
    });
  });

  it("sorts questions and sections together by their order", () => {
    const { items, skipped } = toImportedForm(
      microsoftForm(
        [
          microsoftQuestion("TextField", "Fifth", {}, { order: 11_000_500 }),
          microsoftQuestion("Ranking", "Gone late", {}, { order: 10_000_500 }),
          microsoftQuestion("TextField", "First", {}, { order: 500.5 }),
          microsoftQuestion("FileUpload", "Gone early", {}, { order: 600 }),
          microsoftQuestion("TextField", "Third", {}, { order: 3_000_500 }),
        ],
        {
          descriptiveQuestions: [
            microsoftSection("Fourth", { order: 9_000_500 }),
            microsoftSection("Second", { order: 2_000_500 }),
          ],
        }
      )
    );

    expect(labelsOf(items)).toEqual([
      "First",
      "Second",
      "Third",
      "Fourth",
      "Fifth",
    ]);
    expect(labelsOf(skipped)).toEqual(["Gone early", "Gone late"]);
  });

  describe("a section", () => {
    const importSections = (questions: object[], ...sections: object[]) =>
      toImportedForm(
        microsoftForm(questions, { descriptiveQuestions: sections })
      );

    it("keeps its title and subtitle, and is never required", () => {
      expect(
        importSections(
          [],
          microsoftSection("About you", {
            required: true,
            subtitle: "So we can place you.",
          })
        )
      ).toMatchObject({
        items: [
          {
            description: "So we can place you.",
            kind: "section",
            label: "About you",
            options: [],
            pattern: "",
            patternMessage: "",
            allowOther: false,
            required: false,
          },
        ],
        skipped: [],
      });
    });

    it.each([null, "", "  "])(
      "is dropped without a word when it is first, with the title and subtitle %j",
      (blank) => {
        const { items, skipped } = importSections(
          [microsoftQuestion("TextField", "Year", {}, { order: 2 })],
          microsoftSection(blank, { order: 1, subtitle: blank })
        );

        expect(labelsOf(items)).toEqual(["Year"]);
        expect(skipped).toEqual([]);
      }
    );

    it("is kept without either when something comes before it", () => {
      const { items } = importSections(
        [microsoftQuestion("TextField", "Year", {}, { order: 1 })],
        microsoftSection(null, { order: 2 })
      );

      expect(items).toMatchObject([
        { label: "Year" },
        { kind: "section", label: "Untitled section" },
      ]);
    });

    it("is kept when it is first with only a subtitle", () => {
      expect(
        importSections([], microsoftSection(null, { subtitle: "Read this" }))
          .items
      ).toMatchObject([
        {
          description: "Read this",
          kind: "section",
          label: "Untitled section",
        },
      ]);
    });
  });

  describe("a matrix", () => {
    it("becomes a question per row, at the group's place, in row order", () => {
      const { items, skipped } = importQuestions(
        row("Venue", 40),
        microsoftQuestion("TextField", "After", {}, { order: 20 }),
        row("Food", 30, { required: true, subtitle: "Not used" }),
        microsoftQuestion("TextField", "Before", {}, { order: 5 }),
        group("Rate us", { subtitle: "Be honest" })
      );

      const rated = {
        description: "Be honest",
        kind: "single_choice",
        options: ["Good", "Fine", "Bad"],
        pattern: "",
        patternMessage: "",
        allowOther: false,
      };
      expect(skipped).toEqual([]);
      expect(items).toHaveLength(4);
      expect(items[0]?.label).toBe("Before");
      expect(items.slice(1, 3)).toEqual([
        { ...rated, label: "Rate us: Food", required: true },
        { ...rated, label: "Rate us: Venue", required: false },
      ]);
      expect(items[3]?.label).toBe("After");
    });

    it("requires every row when the group is required", () => {
      const { items } = importQuestions(
        group("Rate us", { required: true }),
        row("Food", 30),
        row("Venue", 40)
      );

      expect(items.map(({ required }) => required)).toEqual([true, true]);
    });

    it.each([null, "", " "])(
      "uses the row's title alone when the group's is %j",
      (title) => {
        const { items } = importQuestions(group(title), row("Food", 30));

        expect(labelsOf(items)).toEqual(["Food"]);
      }
    );

    it("keeps each row with its own group", () => {
      const { items } = importQuestions(
        group("One"),
        group("Two", {
          id: "g2",
          order: 11,
          choices: [{ id: 1, order: 1, displayText: "Yes" }],
        }),
        row("a", 30, { groupId: "g2" }),
        row("b", 40)
      );

      expect(items).toMatchObject([
        { label: "One: b", options: ["Good", "Fine", "Bad"] },
        { label: "Two: a", options: ["Yes"] },
      ]);
    });

    it.each([null, []])("is left out when its choices are %j", (none) => {
      expect(
        importQuestions(group("Rate us", { choices: none }), row("Food", 30))
      ).toMatchObject({ items: [], skipped: [{ reason: NO_OPTIONS }] });
    });

    it.each([null, "another"])(
      "leaves out a row whose group is %j",
      (groupId) => {
        expect(importQuestions(row("Food", 30, { groupId }))).toMatchObject({
          items: [],
          skipped: [{ label: "Food", reason: UNSUPPORTED }],
        });
      }
    );
  });

  it.each<[string, object, string]>([
    [
      "a file upload",
      microsoftQuestion("FileUpload", "Extra"),
      "File uploads aren't supported",
    ],
    [
      "a ranking",
      microsoftQuestion("Ranking", "Extra", choices("a", "b")),
      "Ranking isn't supported",
    ],
    [
      "an unknown kind of question",
      microsoftQuestion("Hologram", "Extra"),
      UNSUPPORTED,
    ],
    ["a question with no kind", { order: 1, title: "Extra" }, UNSUPPORTED],
    [
      "a choice without options",
      microsoftQuestion("Choice", "Extra", { ChoiceType: 1 }),
      NO_OPTIONS,
    ],
    [
      "a choice with only blank options",
      microsoftQuestion("Choice", "Extra", choices("", " ")),
      NO_OPTIONS,
    ],
    [
      "a rating that does not say how long it is",
      microsoftQuestion("Rating", "Extra", {}),
      NO_OPTIONS,
    ],
  ])("leaves out %s, with the reason", (_case, question, reason) => {
    expect(importQuestions(question)).toMatchObject({
      items: [],
      skipped: [{ label: "Extra", reason }],
    });
  });

  describe.each([
    ["missing", undefined],
    ["null", null],
    ["not JSON", '{"Multiline":tr'],
    ["empty", ""],
    ["not an object", "null"],
  ])("a question whose info is %s", (_case, questionInfo) => {
    it("is read as if the info were empty", () => {
      const broken = (type: string) =>
        microsoftQuestion(type, type, {}, { questionInfo });

      expect(
        importQuestions(broken("TextField"), broken("NPS"), broken("Choice"))
      ).toMatchObject({
        items: [
          { kind: "short_text", label: "TextField" },
          { kind: "single_choice", label: "NPS", options: numbers(0, 10) },
        ],
        skipped: [{ label: "Choice", reason: NO_OPTIONS }],
      });
    });
  });

  describe("options", () => {
    it("are trimmed, without blanks or repeats", () => {
      expect(optionsOf(choices(" Red ", "Blue", "", "  ", "Red"))).toEqual([
        "Red",
        "Blue",
      ]);
    });

    it("leave out Other, which the question allows instead", () => {
      expect(
        itemOf(
          microsoftQuestion("Choice", "Pick", {
            ...choices("Red", "Blue"),
            AllowOtherAnswer: true,
          })
        )
      ).toMatchObject({ allowOther: true, options: ["Red", "Blue"] });
    });

    it("have Other when there would be none without it", () => {
      expect(optionsOf({ ...choices(), AllowOtherAnswer: true })).toEqual([
        "Other",
      ]);
    });

    it("are cut to 200 characters, and stop at 100", () => {
      const long = "a".repeat(200);

      expect(optionsOf(choices(`${long}1`, `${long}2`, "b"))).toEqual([
        long,
        "b",
      ]);
      expect(optionsOf(choices(...numbers(1, 101)))).toEqual(numbers(1, 100));
    });
  });

  it("only gives items that can be saved as they are", () => {
    const title = `  ${"l".repeat(499)} tail`;
    const subtitle = `  ${"d".repeat(2001)}`;
    const text = { subtitle, title };
    const { items } = toImportedForm(
      microsoftForm(
        [
          microsoftQuestion("TextField", title, {}, text),
          microsoftQuestion("Rating", "Rate", {
            Length: 2,
            LeftDescription: "p".repeat(300),
          }),
          group(title, text),
          row(title, 30),
        ],
        { descriptiveQuestions: [microsoftSection(title, text)] }
      )
    );

    expect(items).toHaveLength(4);
    for (const item of items) {
      expect(formItemSchema.parse(item)).toEqual(item);
    }
    expect(
      items.filter(({ description }) => description === "d".repeat(2000))
    ).toHaveLength(3);
  });

  it.each([undefined, null, "", "  "])(
    "names what has the title %j",
    (title) => {
      const { items, skipped } = toImportedForm(
        microsoftForm(
          [
            microsoftQuestion("TextField", title, {}, { order: 1 }),
            microsoftQuestion("FileUpload", title, {}, { order: 3 }),
          ],
          {
            descriptiveQuestions: [
              { ...microsoftSection(null, { order: 2 }), title },
            ],
          }
        )
      );

      expect(labelsOf(items)).toEqual([
        "Untitled question",
        "Untitled section",
      ]);
      expect(labelsOf(skipped)).toEqual(["Untitled item"]);
    }
  );

  it.each([
    ["its title", " Club sign-up ", "Club sign-up"],
    ["a title cut to fit", "t".repeat(501), "t".repeat(500)],
    ["a stand-in when the title is null", null, "Imported questions"],
    ["a stand-in when the title is blank", "  ", "Imported questions"],
  ])("calls the form by %s", (_case, title, expected) => {
    expect(toImportedForm(microsoftForm([], { title })).title).toBe(expected);
  });

  it("copes with fields that are missing or null", () => {
    expect(
      toImportedForm({
        title: "Club sign-up",
        questions: [{ type: "Question.TextField" }],
      })
    ).toEqual({
      items: [
        {
          description: "",
          kind: "short_text",
          label: "Untitled question",
          options: [],
          pattern: "",
          patternMessage: "",
          allowOther: false,
          required: false,
        },
      ],
      message: "",
      skipped: [],
      title: "Club sign-up",
    });
    expect(
      toImportedForm(
        microsoftForm(
          [
            {
              id: null,
              order: null,
              type: "Question.TextField",
              title: "Year",
              subtitle: null,
              required: null,
              groupId: null,
              questionInfo: null,
              choices: null,
            },
          ],
          { descriptiveQuestions: null }
        )
      )
    ).toMatchObject({
      items: [{ label: "Year", required: false }],
      skipped: [],
    });
  });

  it.each([
    [
      "is trimmed, with its lines kept",
      " \nHi!\n\nBring ID. \n",
      "Hi!\n\nBring ID.",
    ],
    ["is empty for null", null, ""],
    ["is empty when missing", undefined, ""],
    ["is empty when blank", " \n ", ""],
    ["is cut at 5000 characters", "a".repeat(5001), "a".repeat(5000)],
    [
      "is cut before an emoji that does not fit",
      `${"a".repeat(4999)}😀`,
      "a".repeat(4999),
    ],
  ])(
    "takes the message from the description, which %s",
    (_case, description, message) => {
      const form = toImportedForm(microsoftForm([], { description }));

      expect(form.message).toBe(message);
      expect(form.skipped).toEqual([]);
      expect(formMessageSchema.parse(form.message)).toBe(form.message);
    }
  );

  it.each([
    ["nothing", null],
    ["text", "form"],
    ["a list", []],
    ["an empty object", {}],
    ["a form without questions", { title: "Club sign-up" }],
    ["questions that are not a list", { title: "Club sign-up", questions: {} }],
    ["a title that is not text", { title: 5, questions: [] }],
    ["an error", { error: { code: "1", message: "No" } }],
  ])("throws for %s", (_case, body) => {
    expect(() => toImportedForm(body)).toThrow();
  });
});
