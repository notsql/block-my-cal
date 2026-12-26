import type { AnswerValue, FormItem } from "@bmc/models/form-item";
import { describe, expect, it } from "vitest";

import {
  answerErrors,
  formSections,
  fromFormAnswers,
  toFormAnswers,
} from "@/components/booking/form-answers";

import {
  aboutYou,
  diet,
  driver,
  experience,
  motivation,
  studentNumber,
  year,
} from "./form-fixture";

const BLANK = "Answer this question";

describe("formSections", () => {
  it("splits the form at each section, in order", () => {
    expect(
      formSections([
        studentNumber(),
        year(),
        aboutYou(),
        motivation(),
        diet(),
        experience(),
        driver(),
      ])
    ).toEqual({
      details: [studentNumber(), year()],
      sections: [
        { section: aboutYou(), questions: [motivation(), diet()] },
        { section: experience(), questions: [driver()] },
      ],
    });
  });

  it("keeps a section with no questions", () => {
    expect(formSections([aboutYou(), experience(), driver()])).toEqual({
      details: [],
      sections: [
        { section: aboutYou(), questions: [] },
        { section: experience(), questions: [driver()] },
      ],
    });
  });

  it("has nothing for an empty form", () => {
    expect(formSections([])).toEqual({ details: [], sections: [] });
  });
});

describe("answerErrors", () => {
  it.each<[string, FormItem, AnswerValue | undefined]>([
    ["a missing answer", studentNumber(), undefined],
    ["empty text", studentNumber(), ""],
    ["text of only spaces", studentNumber(), "   "],
    ["long text of only line breaks", motivation(), "\n \n"],
    ["no choice", year(), undefined],
    ["an empty list", diet(), []],
    ["no yes or no", driver(), undefined],
  ])("refuses %s to a required question", (_case, item, value) => {
    const required = { ...item, required: true };
    const answers = value === undefined ? {} : { [item.id]: value };

    expect(answerErrors([required], answers)).toEqual({ [item.id]: BLANK });
    expect(answerErrors([item], answers)).toEqual({});
  });

  it("takes No as an answer", () => {
    const item = driver({ required: true });

    expect(answerErrors([item], { [item.id]: false })).toEqual({});
  });

  it.each([
    ["short", studentNumber(), 500, "Keep it under 500 characters"],
    ["long", motivation(), 5000, "Keep it under 5000 characters"],
  ])("limits %s text, required or not", (_case, item, limit, message) => {
    const longest = { [item.id]: "a".repeat(limit) };
    const tooLong = { [item.id]: "a".repeat(limit + 1) };

    expect(answerErrors([item], longest)).toEqual({});
    expect(answerErrors([item], tooLong)).toEqual({ [item.id]: message });
    expect(answerErrors([{ ...item, required: true }], tooLong)).toEqual({
      [item.id]: message,
    });
  });

  it("names every question with a problem and no other", () => {
    const number = studentNumber({ required: true });
    const choice = year({ required: true });
    const food = diet({ required: true });

    expect(
      answerErrors([number, choice, food], { [choice.id]: "Second" })
    ).toEqual({ [number.id]: BLANK, [food.id]: BLANK });
  });
});

describe("toFormAnswers", () => {
  it("lists what was answered, including No", () => {
    expect(
      toFormAnswers([studentNumber(), aboutYou(), year(), diet(), driver()], {
        [studentNumber().id]: "A0123456X",
        [year().id]: "Second",
        [diet().id]: ["Vegan", "No nuts"],
        [driver().id]: false,
      })
    ).toEqual([
      { itemId: studentNumber().id, value: "A0123456X" },
      { itemId: year().id, value: "Second" },
      { itemId: diet().id, value: ["Vegan", "No nuts"] },
      { itemId: driver().id, value: false },
    ]);
  });

  it("leaves out unanswered questions", () => {
    expect(
      toFormAnswers([studentNumber(), motivation(), year(), diet(), driver()], {
        [studentNumber().id]: "",
        [motivation().id]: "  \n",
        [diet().id]: [],
      })
    ).toEqual([]);
  });

  it("leaves out answers to questions not in the form", () => {
    expect(
      toFormAnswers([studentNumber()], {
        [studentNumber().id]: "A0123456X",
        [motivation().id]: "Robots",
      })
    ).toEqual([{ itemId: studentNumber().id, value: "A0123456X" }]);
  });
});

describe("fromFormAnswers", () => {
  it("gives each saved answer by its question", () => {
    expect(
      fromFormAnswers(
        [motivation(), aboutYou(), year(), diet(), driver()],
        [
          { itemId: motivation().id, value: "I like\nrobots" },
          { itemId: year().id, value: "Second" },
          { itemId: diet().id, value: ["Vegan", "Halal"] },
          { itemId: driver().id, value: false },
        ]
      )
    ).toEqual({
      [motivation().id]: "I like\nrobots",
      [year().id]: "Second",
      [diet().id]: ["Vegan", "Halal"],
      [driver().id]: false,
    });
  });

  it("drops picks that are no longer options", () => {
    expect(
      fromFormAnswers(
        [year(), diet()],
        [
          { itemId: year().id, value: "Fourth" },
          { itemId: diet().id, value: ["Vegan", "Kosher"] },
        ]
      )
    ).toEqual({ [diet().id]: ["Vegan"] });
  });

  it("leaves a question unanswered when all its picks are gone", () => {
    const form = [diet({ required: true })];
    const answers = fromFormAnswers(form, [
      { itemId: diet().id, value: ["Kosher"] },
    ]);

    expect(answerErrors(form, answers)).toEqual({ [diet().id]: BLANK });
  });

  it("drops answers to questions no longer there", () => {
    expect(
      fromFormAnswers(
        [studentNumber()],
        [
          { itemId: studentNumber().id, value: "A0123456X" },
          { itemId: motivation().id, value: "Robots" },
        ]
      )
    ).toEqual({ [studentNumber().id]: "A0123456X" });
  });
});
