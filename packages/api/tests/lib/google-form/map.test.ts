import { ANSWER_FORMATS } from "@bmc/models/answer-pattern";
import { formMessageSchema } from "@bmc/models/event";
import { formItemSchema } from "@bmc/models/form-item";
import { describe, expect, it } from "vitest";

import { toImportedForm } from "../../../src/lib/google-form/map";
import {
  entry,
  googleForm,
  googleItem,
  gridRow,
  OTHER_OPTION,
  options,
} from "../../helpers/google-form";

const UNSUPPORTED = "This question type isn't supported";
const NO_OPTIONS = "It has no options";
const SHORT = 0;
const LONG = 1;
const RADIO = 2;
const DROP_DOWN = 3;
const CHECKBOXES = 4;
const SCALE = 5;
const TEXT_BLOCK = 6;
const GRID = 7;
const SECTION = 8;
const DATE = 9;
const TIME = 10;
const IMAGE = 11;
const VIDEO = 12;
const FILE_UPLOAD = 13;
const RATING = 18;

const importItems = (...items: unknown[]) => toImportedForm(googleForm(items));

const itemOf = (item: unknown) => {
  const { items, skipped } = importItems(item);

  expect(skipped).toEqual([]);
  expect(items).toHaveLength(1);

  return items[0];
};

const optionsOf = (wanted: unknown[]) =>
  itemOf(googleItem(RADIO, "Pick", [entry(wanted)]))?.options;

const labelsOf = (rows: { label: string }[]) => rows.map(({ label }) => label);

const numbers = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => String(from + index));

const patternOf = (label: string) =>
  ANSWER_FORMATS.find((format) => format.label === label)?.pattern;

const COLUMNS = options("Good", "Bad");

describe("toImportedForm", () => {
  it("reads a form as Google writes it", () => {
    const form = toImportedForm(
      googleForm(
        [
          [
            1_236_857_849,
            "First and Last Name",
            null,
            0,
            [[1_583_113_208, null, 1]],
          ],
          [
            717_831_237,
            "Do you agree?",
            "Help text",
            2,
            [
              [
                1,
                [
                  ["Yes", null, null, null, 0],
                  ["No", null, null, null, 0],
                  ["", null, null, null, 1],
                ],
                1,
              ],
            ],
          ],
          [
            1_349_469_324,
            "When can you help?",
            null,
            7,
            [
              [
                962_303_074,
                [["Morning"], ["Afternoon"]],
                0,
                ["Mondays"],
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                [1],
              ],
              [
                1_226_057_007,
                [["Morning"], ["Afternoon"]],
                0,
                ["Tuesdays"],
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                [1],
              ],
            ],
          ],
          [1_993_491_318, "About you", null, 8, null],
        ],
        { description: "Welcome" }
      )
    );

    const plain = {
      description: "",
      options: [],
      pattern: "",
      patternMessage: "",
      allowOther: false,
      required: false,
    };
    const helping = {
      ...plain,
      kind: "multi_choice",
      options: ["Morning", "Afternoon"],
    };
    expect(form).toEqual({
      items: [
        {
          ...plain,
          kind: "short_text",
          label: "First and Last Name",
          required: true,
        },
        {
          ...plain,
          description: "Help text",
          kind: "single_choice",
          label: "Do you agree?",
          options: ["Yes", "No"],
          allowOther: true,
          required: true,
        },
        { ...helping, label: "When can you help?: Mondays" },
        { ...helping, label: "When can you help?: Tuesdays" },
        { ...plain, kind: "section", label: "About you" },
      ],
      message: "Welcome",
      skipped: [],
      title: "Club sign-up",
    });
  });

  describe("each kind of question", () => {
    it.each<[string, number, unknown[], object]>([
      ["a short text", SHORT, entry(), {}],
      ["a paragraph", LONG, entry(), { kind: "long_text" }],
      ["a date", DATE, entry(), {}],
      ["a time", TIME, entry(), {}],
      [
        "radio buttons",
        RADIO,
        entry(options("Red", "Blue")),
        { kind: "single_choice", options: ["Red", "Blue"] },
      ],
      [
        "a drop-down",
        DROP_DOWN,
        entry(options("Red", "Blue")),
        { kind: "single_choice", options: ["Red", "Blue"] },
      ],
      [
        "checkboxes",
        CHECKBOXES,
        entry(options("Red", "Blue")),
        { kind: "multi_choice", options: ["Red", "Blue"] },
      ],
      [
        "a scale without labels",
        SCALE,
        entry(options("0", "1", "2")),
        { kind: "single_choice", options: ["0", "1", "2"] },
      ],
      [
        "a scale with both ends labelled",
        SCALE,
        entry(options("1", "2", "3"), { labels: ["Not at all", "Very"] }),
        {
          kind: "single_choice",
          options: ["1 (Not at all)", "2", "3 (Very)"],
        },
      ],
      [
        "a scale with only its last end labelled",
        SCALE,
        entry(options("1", "2", "3"), { labels: [" ", "Very"] }),
        { kind: "single_choice", options: ["1", "2", "3 (Very)"] },
      ],
      [
        "a scale with only its first end labelled",
        SCALE,
        entry(options("1", "2", "3"), { labels: ["Not at all", null] }),
        { kind: "single_choice", options: ["1 (Not at all)", "2", "3"] },
      ],
      [
        "a rating",
        RATING,
        entry(options(...numbers(1, 5))),
        { kind: "single_choice", options: numbers(1, 5) },
      ],
    ])("turns %s into a notcal question", (_case, type, asked, expected) => {
      expect(itemOf(googleItem(type, "Tell us", [asked]))).toEqual({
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

    it.each([
      [1, true],
      [0, false],
      [null, false],
    ])("reads the required mark %j as %j", (required, expected) => {
      expect(
        itemOf(googleItem(SHORT, "Year", [entry(null, { required })]))?.required
      ).toBe(expected);
    });

    it.each([
      ["an email address", [[2, 102]], patternOf("Email")],
      ["a link", [[2, 103]], patternOf("Link")],
      ["text that contains something", [[2, 100, [""]]], ""],
      ["a number above another", [[1, 1, ["5"]]], ""],
      ["nothing in particular", [], ""],
      ["something malformed", "junk", ""],
    ])("holds a short answer to %s", (_case, validation, pattern) => {
      expect(pattern).toBeDefined();
      expect(
        itemOf(googleItem(SHORT, "Contact", [entry(null, { validation })]))
      ).toMatchObject({ kind: "short_text", pattern });
    });

    it("gives no other kind of question a format", () => {
      expect(
        itemOf(
          googleItem(LONG, "Contact", [entry(null, { validation: [[2, 102]] })])
        )
      ).toMatchObject({ kind: "long_text", pattern: "" });
    });
  });

  it("turns a section into a section, with its description", () => {
    expect(
      itemOf(googleItem(SECTION, "About you", null, "So we can place you."))
    ).toEqual({
      description: "So we can place you.",
      kind: "section",
      label: "About you",
      options: [],
      pattern: "",
      patternMessage: "",
      allowOther: false,
      required: false,
    });
  });

  describe("a grid", () => {
    it.each([
      ["one answer", 0, "single_choice"],
      ["several answers", 1, "multi_choice"],
    ])("that takes %s becomes a question per row", (_case, several, kind) => {
      const { items, skipped } = importItems(
        googleItem(
          GRID,
          "Rate us",
          [
            gridRow("Food", COLUMNS, { required: 1, several }),
            gridRow("Venue", COLUMNS, { several }),
          ],
          "Be honest"
        )
      );

      const rated = {
        description: "Be honest",
        kind,
        options: ["Good", "Bad"],
        pattern: "",
        patternMessage: "",
        allowOther: false,
      };
      expect(skipped).toEqual([]);
      expect(items).toEqual([
        { ...rated, label: "Rate us: Food", required: true },
        { ...rated, label: "Rate us: Venue", required: false },
      ]);
    });

    it("that does not say how many answers it takes, takes one", () => {
      expect(
        itemOf(
          googleItem(GRID, "Rate us", [entry(COLUMNS, { labels: ["Food"] })])
        )
      ).toMatchObject({ kind: "single_choice", label: "Rate us: Food" });
    });

    it.each([null, "", " "])(
      "uses the row alone when its title is %j",
      (title) => {
        expect(
          itemOf(googleItem(GRID, title, [gridRow("Food", COLUMNS)]))?.label
        ).toBe("Food");
      }
    );

    it("names a row that has no label", () => {
      expect(
        itemOf(googleItem(GRID, "Rate us", [gridRow(null, COLUMNS)]))?.label
      ).toBe("Rate us: Untitled question");
    });

    it.each([null, []])("gives nothing when its rows are %j", (rows) => {
      expect(importItems(googleItem(GRID, "Rate us", rows))).toMatchObject({
        items: [],
        skipped: [],
      });
    });

    it("is left out when it has no columns", () => {
      expect(
        importItems(googleItem(GRID, "Rate us", [gridRow("Food", [])]))
      ).toMatchObject({ items: [], skipped: [{ reason: NO_OPTIONS }] });
    });
  });

  it("keeps the form's order, around what is left out", () => {
    const { items, skipped } = importItems(
      googleItem(SHORT, "One", [entry()]),
      googleItem(IMAGE, "Logo"),
      googleItem(SECTION, "Two"),
      googleItem(GRID, "Rate us", [
        gridRow("Food", COLUMNS),
        gridRow("Venue", COLUMNS),
      ]),
      googleItem(VIDEO, "Intro"),
      googleItem(DATE, "Three", [entry()])
    );

    expect(labelsOf(items)).toEqual([
      "One",
      "Two",
      "Rate us: Food",
      "Rate us: Venue",
      "Three",
    ]);
    expect(labelsOf(skipped)).toEqual(["Logo", "Intro"]);
  });

  it.each<[string, unknown[], string]>([
    [
      "a text block",
      googleItem(TEXT_BLOCK, "Extra"),
      "Text blocks aren't supported",
    ],
    ["an image", googleItem(IMAGE, "Extra"), "Images aren't supported"],
    ["a video", googleItem(VIDEO, "Extra"), "Videos aren't supported"],
    [
      "a file upload",
      googleItem(FILE_UPLOAD, "Extra", [entry()]),
      "File uploads aren't supported",
    ],
    [
      "an unknown kind of question",
      googleItem(99, "Extra", [entry()]),
      UNSUPPORTED,
    ],
    [
      "a choice whose options are null",
      googleItem(RADIO, "Extra", [entry()]),
      NO_OPTIONS,
    ],
    [
      "a choice with only blank options",
      googleItem(CHECKBOXES, "Extra", [entry(options("", " "))]),
      NO_OPTIONS,
    ],
    [
      "a scale without options",
      googleItem(SCALE, "Extra", [entry([], { labels: ["Low", "High"] })]),
      NO_OPTIONS,
    ],
  ])("leaves out %s, with the reason", (_case, item, reason) => {
    expect(importItems(item)).toMatchObject({
      items: [],
      skipped: [{ label: "Extra", reason }],
    });
  });

  it.each<[string, unknown]>([
    ["null", null],
    ["text", "junk"],
    ["a number", 5],
    ["an object", {}],
    ["an empty list", []],
    ["a list without a type", [1, null, null, null, [entry()]]],
  ])("leaves out a malformed item, %s, and reads the rest", (_case, item) => {
    expect(
      importItems(
        googleItem(SHORT, "Before", [entry()]),
        item,
        googleItem(SHORT, "After", [entry()])
      )
    ).toMatchObject({
      items: [{ label: "Before" }, { label: "After" }],
      skipped: [{ label: "Untitled item", reason: UNSUPPORTED }],
    });
  });

  it.each<[string, unknown]>([
    ["entries that are not a list", googleItem(RADIO, "Odd", "junk")],
    ["an entry that is null", googleItem(RADIO, "Odd", [null])],
    ["options that are not a list", googleItem(RADIO, "Odd", [entry("junk")])],
    ["a title that is not text", [1, { a: 1 }, null, SHORT, [entry()]]],
    ["a grid row that is null", googleItem(GRID, "Odd", [null])],
  ])("still reads the other questions around %s", (_case, item) => {
    const { items } = importItems(
      googleItem(SHORT, "Before", [entry()]),
      item,
      googleItem(SHORT, "After", [entry()])
    );

    expect(labelsOf(items)).toEqual(
      expect.arrayContaining(["Before", "After"])
    );
  });

  describe("options", () => {
    it("are trimmed, without blanks or repeats", () => {
      expect(optionsOf(options(" Red ", "Blue", "", "  ", "Red"))).toEqual([
        "Red",
        "Blue",
      ]);
    });

    it.each([
      ["radio buttons", RADIO],
      ["checkboxes", CHECKBOXES],
    ])("leave out Other, which %s allow instead", (_case, type) => {
      expect(
        itemOf(
          googleItem(type, "Pick", [entry([...options("Red"), OTHER_OPTION])])
        )
      ).toMatchObject({ allowOther: true, options: ["Red"] });
    });

    it("have Other when there would be none without it", () => {
      expect(optionsOf([OTHER_OPTION])).toEqual(["Other"]);
    });

    it("are cut to 200 characters, then judged for repeats", () => {
      const long = "a".repeat(200);

      expect(optionsOf(options(`${long}1`, `${long}2`, "b"))).toEqual([
        long,
        "b",
      ]);
    });

    it("stop at the first 100 that are kept", () => {
      expect(optionsOf(options("1", "", ...numbers(1, 101)))).toEqual(
        numbers(1, 100)
      );
    });
  });

  it("only gives items that can be saved as they are", () => {
    const title = `  ${"l".repeat(499)} tail`;
    const description = `  ${"d".repeat(2001)}`;
    const { items } = importItems(
      googleItem(
        SHORT,
        title,
        [entry(null, { validation: [[2, 102]] })],
        description
      ),
      googleItem(SECTION, title, null, description),
      googleItem(GRID, title, [gridRow(title, COLUMNS)], description),
      googleItem(SCALE, "Rate", [
        entry(options("1", "2"), { labels: ["p".repeat(300), "Great"] }),
      ])
    );

    expect(items).toHaveLength(4);
    for (const item of items) {
      expect(formItemSchema.parse(item)).toEqual(item);
    }
    expect(
      items.filter(({ description: kept }) => kept === "d".repeat(2000))
    ).toHaveLength(3);
  });

  it.each([undefined, null, "", "  "])(
    "names what has the title %j",
    (title) => {
      const { items, skipped } = importItems(
        googleItem(SHORT, title, [entry()]),
        googleItem(SECTION, title),
        googleItem(IMAGE, title)
      );

      expect(labelsOf(items)).toEqual([
        "Untitled question",
        "Untitled section",
      ]);
      expect(labelsOf(skipped)).toEqual(["Untitled item"]);
    }
  );

  it.each([
    ["its title", { title: " Club sign-up " }, "Club sign-up"],
    ["its document's title", { title: null }, "Sign-up (copy)"],
    [
      "its document's title when its own is blank",
      { title: " " },
      "Sign-up (copy)",
    ],
    ["a stand-in", { documentTitle: null, title: null }, "Imported questions"],
    ["a title cut to fit", { title: "t".repeat(501) }, "t".repeat(500)],
  ])("calls the form by %s", (_case, titles, expected) => {
    expect(toImportedForm(googleForm([], titles)).title).toBe(expected);
  });

  it.each([
    [
      "is trimmed, with its lines kept",
      " \nHi!\n\nBring ID. \n",
      "Hi!\n\nBring ID.",
    ],
    ["is empty for null", null, ""],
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
      const form = toImportedForm(googleForm([], { description }));

      expect(form.message).toBe(message);
      expect(form.skipped).toEqual([]);
      expect(formMessageSchema.parse(form.message)).toBe(form.message);
    }
  );

  it.each<[string, unknown]>([
    ["null", googleForm(null)],
    ["missing", [null, ["Welcome"], "/forms", "Sign-up (copy)"]],
    ["empty", googleForm([])],
  ])("gives empty lists when the items are %s", (_case, data) => {
    expect(toImportedForm(data)).toMatchObject({ items: [], skipped: [] });
  });

  it("copes with a form that says nothing at all", () => {
    expect(toImportedForm([null, []])).toEqual({
      items: [],
      message: "",
      skipped: [],
      title: "Imported questions",
    });
  });

  it.each<[string, unknown]>([
    ["nothing", null],
    ["text", "form"],
    ["an object", {}],
    ["an empty list", []],
    ["a form that is null", [null, null, "/forms"]],
    ["a form that is not a list", [null, { 1: [] }, "/forms"]],
    ["items that are text", googleForm("junk")],
    ["items that are an object", googleForm({})],
  ])("throws for %s", (_case, data) => {
    expect(() => toImportedForm(data)).toThrow();
  });
});
