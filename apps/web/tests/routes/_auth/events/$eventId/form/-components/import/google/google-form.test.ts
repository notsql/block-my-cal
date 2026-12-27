import { formMessageSchema } from "@bmc/models/event";
import { formItemSchema } from "@bmc/models/form-item";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  FormAccessError,
  readGoogleForm,
  toImportedForm,
} from "@/routes/_auth/events/$eventId/form/-components/import/google/google-form";

import {
  googleChoice,
  googleForm,
  googleQuestion,
  values,
} from "./google-fixture";

const importItems = (...items: object[]) => toImportedForm(googleForm(items));

const itemOf = (item: object) => {
  const { items, skipped } = importItems(item);

  expect(skipped).toEqual([]);
  expect(items).toHaveLength(1);

  return items[0];
};

const optionsOf = (options: object[]) =>
  itemOf(googleQuestion("Pick", googleChoice("RADIO", options)))?.options;

const numbers = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => String(from + index));

const grid = (type: "CHECKBOX" | "RADIO", item: object = {}) => ({
  itemId: "1a2b3c4d",
  title: "Rate us",
  questionGroupItem: {
    questions: [
      { questionId: "a", required: true, rowQuestion: { title: "Food" } },
      { questionId: "b", rowQuestion: { title: "Venue" } },
    ],
    grid: { columns: { type, options: values("Good", "Bad") } },
  },
  ...item,
});

describe("toImportedForm", () => {
  describe("each kind of question", () => {
    it.each<[string, object, object]>([
      ["a short text", { textQuestion: {} }, { kind: "short_text" }],
      [
        "a paragraph",
        { textQuestion: { paragraph: true } },
        { kind: "long_text" },
      ],
      ["a date", { dateQuestion: {} }, { kind: "short_text" }],
      ["a time", { timeQuestion: {} }, { kind: "short_text" }],
      [
        "radio buttons",
        googleChoice("RADIO", values("Red", "Blue")),
        { kind: "single_choice", options: ["Red", "Blue"] },
      ],
      [
        "a drop-down",
        googleChoice("DROP_DOWN", values("Red", "Blue")),
        { kind: "single_choice", options: ["Red", "Blue"] },
      ],
      [
        "checkboxes",
        googleChoice("CHECKBOX", values("Red", "Blue")),
        { kind: "multi_choice", options: ["Red", "Blue"] },
      ],
      [
        "a scale",
        { scaleQuestion: { low: 1, high: 4 } },
        { kind: "single_choice", options: ["1", "2", "3", "4"] },
      ],
      [
        "a scale from zero, which Google leaves out",
        { scaleQuestion: { high: 3 } },
        { kind: "single_choice", options: ["0", "1", "2", "3"] },
      ],
      [
        "a scale with both ends labelled",
        {
          scaleQuestion: {
            low: 1,
            high: 3,
            lowLabel: "Poor",
            highLabel: "Great",
          },
        },
        { kind: "single_choice", options: ["1 (Poor)", "2", "3 (Great)"] },
      ],
      [
        "a scale with one end labelled",
        { scaleQuestion: { low: 1, high: 3, highLabel: "Great" } },
        { kind: "single_choice", options: ["1", "2", "3 (Great)"] },
      ],
      [
        "a rating",
        { ratingQuestion: { ratingScaleLevel: 5, iconType: "STAR" } },
        { kind: "single_choice", options: numbers(1, 5) },
      ],
    ])("turns %s into a notcal question", (_case, question, expected) => {
      expect(itemOf(googleQuestion("Tell us", question))).toEqual({
        allowOther: false,
        description: "",
        label: "Tell us",
        options: [],
        pattern: "",
        patternMessage: "",
        required: false,
        ...expected,
      });
    });

    it("keeps the description and whether an answer is required", () => {
      expect(
        itemOf(
          googleQuestion(
            "Year",
            { required: true, textQuestion: {} },
            { description: "Of study" }
          )
        )
      ).toMatchObject({ description: "Of study", required: true });
    });
  });

  it("turns a page break into a section", () => {
    expect(
      itemOf({
        itemId: "1",
        title: "About you",
        description: "So we can place you.",
        pageBreakItem: {},
      })
    ).toEqual({
      allowOther: false,
      description: "So we can place you.",
      kind: "section",
      label: "About you",
      options: [],
      pattern: "",
      patternMessage: "",
      required: false,
    });
  });

  describe("a grid", () => {
    it.each([
      ["RADIO", "single_choice"],
      ["CHECKBOX", "multi_choice"],
    ] as const)("of %s becomes a question per row", (type, kind) => {
      expect(importItems(grid(type)).items).toEqual([
        {
          allowOther: false,
          description: "",
          kind,
          label: "Rate us: Food",
          options: ["Good", "Bad"],
          pattern: "",
          patternMessage: "",
          required: true,
        },
        {
          allowOther: false,
          description: "",
          kind,
          label: "Rate us: Venue",
          options: ["Good", "Bad"],
          pattern: "",
          patternMessage: "",
          required: false,
        },
      ]);
    });

    it("without a title uses the row's alone", () => {
      const { items } = importItems(grid("RADIO", { title: undefined }));

      expect(items.map(({ label }) => label)).toEqual(["Food", "Venue"]);
    });
  });

  it("keeps the form's order, around what is left out", () => {
    const { items, skipped } = importItems(
      googleQuestion("One", { textQuestion: {} }),
      { itemId: "2", title: "Logo", imageItem: {} },
      { itemId: "3", title: "Two", pageBreakItem: {} },
      grid("RADIO"),
      { itemId: "4", title: "Intro", videoItem: {} },
      googleQuestion("Three", { dateQuestion: {} })
    );

    expect(items.map(({ label }) => label)).toEqual([
      "One",
      "Two",
      "Rate us: Food",
      "Rate us: Venue",
      "Three",
    ]);
    expect(skipped.map(({ label }) => label)).toEqual(["Logo", "Intro"]);
  });

  describe("what is left out", () => {
    it.each<[string, object, string]>([
      [
        "a file upload",
        googleQuestion("Extra", { fileUploadQuestion: { folderId: "f" } }),
        "File uploads aren't supported",
      ],
      [
        "an image",
        { itemId: "1", title: "Extra", imageItem: { image: {} } },
        "Images aren't supported",
      ],
      [
        "a video",
        { itemId: "1", title: "Extra", videoItem: { video: {} } },
        "Videos aren't supported",
      ],
      [
        "a text block",
        { itemId: "1", title: "Extra", textItem: {} },
        "Text blocks aren't supported",
      ],
      [
        "an unknown kind of question",
        googleQuestion("Extra", { drawingQuestion: {} }),
        "This question type isn't supported",
      ],
      [
        "an unknown kind of item",
        { itemId: "1", title: "Extra", hologramItem: {} },
        "This question type isn't supported",
      ],
      [
        "a choice without options",
        googleQuestion("Extra", { choiceQuestion: { type: "RADIO" } }),
        "It has no options",
      ],
      [
        "a choice with only blank options",
        googleQuestion("Extra", googleChoice("CHECKBOX", [{}, { value: " " }])),
        "It has no options",
      ],
    ])("lists %s with the reason", (_case, item, reason) => {
      expect(importItems(item)).toMatchObject({
        items: [],
        skipped: [{ label: "Extra", reason }],
      });
    });
  });

  describe("options", () => {
    it("are trimmed, without blanks or repeats", () => {
      expect(
        optionsOf([...values(" Red ", "Blue", "", "  ", "Red"), {}])
      ).toEqual(["Red", "Blue"]);
    });

    it.each(["RADIO", "CHECKBOX"] as const)(
      "leave out Other, which %s allows instead",
      (type) => {
        const { items } = importItems(
          googleQuestion(
            "Pick",
            googleChoice(type, [...values("Red", "Other"), { isOther: true }])
          ),
          googleQuestion("Plain", googleChoice(type, values("Red")))
        );

        expect(items).toMatchObject([
          { allowOther: true, options: ["Red"] },
          { allowOther: false, options: ["Red"] },
        ]);
      }
    );

    it("have Other when there would be none without it", () => {
      expect(optionsOf([{ isOther: true }])).toEqual(["Other"]);
      expect(optionsOf([...values(" "), { isOther: true }])).toEqual(["Other"]);
    });

    it("are cut to 200 characters, then judged for repeats", () => {
      const long = "a".repeat(200);

      expect(optionsOf(values(`${long}1`, `${long}2`, "b"))).toEqual([
        long,
        "b",
      ]);
    });

    it("stop at the first 100 that are kept", () => {
      const wanted = numbers(1, 101);

      expect(optionsOf(values("1", "", ...wanted))).toEqual(numbers(1, 100));
    });
  });

  it("cuts labels and descriptions to fit", () => {
    const text = {
      title: "l".repeat(501),
      description: "d".repeat(2001),
    };
    const { items } = importItems(
      googleQuestion(text.title, { textQuestion: {} }, text),
      { itemId: "2", ...text, pageBreakItem: {} },
      grid("RADIO", text)
    );

    expect(items).toHaveLength(4);
    for (const item of items) {
      expect(item.label).toBe("l".repeat(500));
      expect(formItemSchema.safeParse(item).success).toBe(true);
    }
    expect(items[0]?.description).toBe("d".repeat(2000));
    expect(items[1]?.description).toBe("d".repeat(2000));
  });

  it("only gives items that can be saved as they are", () => {
    const { items } = importItems(
      googleQuestion(
        `  ${"l".repeat(499)} tail`,
        googleChoice("RADIO", values(`${"o".repeat(199)} x`, "o".repeat(199))),
        { description: "  spaced  " }
      ),
      googleQuestion("Scale", {
        scaleQuestion: { low: 1, high: 2, lowLabel: "p".repeat(300) },
      })
    );

    expect(items).toHaveLength(2);
    for (const item of items) {
      expect(formItemSchema.parse(item)).toEqual(item);
    }
  });

  it.each([undefined, "", "  "])("names what has the title %j", (title) => {
    const { items, skipped } = importItems(
      googleQuestion(title, { textQuestion: {} }),
      { itemId: "2", title, pageBreakItem: {} },
      { itemId: "3", title, imageItem: {} }
    );

    expect(items.map(({ label }) => label)).toEqual([
      "Untitled question",
      "Untitled section",
    ]);
    expect(skipped.map(({ label }) => label)).toEqual(["Untitled item"]);
  });

  it.each([
    ["its title", { title: " Club sign-up " }, "Club sign-up"],
    ["its file's name", { title: undefined }, "Sign-up (copy)"],
    [
      "a stand-in",
      { title: undefined, documentTitle: undefined },
      "Imported questions",
    ],
    ["a title cut to fit", { title: "t".repeat(501) }, "t".repeat(500)],
  ])("calls the form by %s", (_case, info, title) => {
    expect(toImportedForm(googleForm([], info)).title).toBe(title);
  });

  it("gives empty lists for a form with no items", () => {
    expect(toImportedForm(googleForm())).toEqual({
      items: [],
      message: "",
      skipped: [],
      title: "Club sign-up",
    });
  });

  describe("the message, from the form's description", () => {
    const messageOf = (description?: string) =>
      toImportedForm(googleForm([], { description })).message;

    it("is trimmed, with its lines kept, and never listed as left out", () => {
      expect(
        toImportedForm(
          googleForm([], { description: " \nWelcome!\n\nBring ID. \n" })
        )
      ).toEqual({
        items: [],
        message: "Welcome!\n\nBring ID.",
        skipped: [],
        title: "Club sign-up",
      });
    });

    it.each([undefined, "", " \n "])("is empty for %j", (description) => {
      expect(messageOf(description)).toBe("");
    });

    it.each([
      ["at 5000 characters", "a".repeat(5001), "a".repeat(5000)],
      ["once trimmed", `  ${"a".repeat(5000)}  `, "a".repeat(5000)],
      [
        "before an emoji that does not fit",
        `${"a".repeat(4999)}😀`,
        "a".repeat(4999),
      ],
      [
        "after an emoji that just fits",
        `${"a".repeat(4998)}😀b`,
        `${"a".repeat(4998)}😀`,
      ],
    ])("is cut %s", (_case, description, message) => {
      expect(messageOf(description)).toBe(message);
      expect(formMessageSchema.parse(message)).toBe(message);
    });
  });
});

describe("readGoogleForm", () => {
  const fetchMock = vi.fn<typeof fetch>();

  const failure = async (): Promise<unknown> =>
    await readGoogleForm("form-1", "token-1").then(
      () => {
        throw new Error("The form was read");
      },
      (error: unknown) => error
    );

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks Google for the form with the member's token", async () => {
    fetchMock.mockResolvedValue(
      Response.json(googleForm([googleQuestion("Year", { textQuestion: {} })]))
    );

    const form = await readGoogleForm("a/b?c", "token-1");

    expect(form).toMatchObject({
      items: [{ kind: "short_text", label: "Year" }],
      skipped: [],
      title: "Club sign-up",
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    const request = new Request(...(fetchMock.mock.calls[0] ?? [""]));
    expect(request.method).toBe("GET");
    expect(request.url).toBe("https://forms.googleapis.com/v1/forms/a%2Fb%3Fc");
    expect(request.headers.get("authorization")).toBe("Bearer token-1");
  });

  it.each([401, 403])("says Google refused access on %i", async (status) => {
    fetchMock.mockResolvedValue(Response.json({}, { status }));

    expect(await failure()).toBeInstanceOf(FormAccessError);
  });

  it.each([404, 429, 500])("fails differently on %i", async (status) => {
    fetchMock.mockResolvedValue(Response.json({}, { status }));

    const error = await failure();

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(FormAccessError);
    expect(error).not.toHaveProperty("message", "The form was read");
  });
});
