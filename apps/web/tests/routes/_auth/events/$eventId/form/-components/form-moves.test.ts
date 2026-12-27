import type { FormItemView } from "@bmc/models/form-item";
import { describe, expect, it } from "vitest";

import {
  applyMove,
  moveDown,
  moveUp,
} from "@/routes/_auth/events/$eventId/form/-components/form-moves";

// "A" is a section, "a1" a question; the id is the letter given.
const form = (...letters: string[]): FormItemView[] =>
  letters.map((id) => ({
    allowOther: false,
    answerCount: 0,
    description: "",
    id,
    kind: id === id.toUpperCase() ? "section" : "short_text",
    label: id,
    options: [],
    pattern: "",
    patternMessage: "",
    required: false,
  }));

const ids = (items: FormItemView[]) => items.map(({ id }) => id);

const FORM = form("d1", "d2", "A", "a1", "a2", "B", "C", "c1");

describe("applyMove", () => {
  it.each([
    ["to the very start", "a1", null, "a1 d1 d2 A a2 B C c1"],
    ["down within its block", "d1", "d2", "d2 d1 A a1 a2 B C c1"],
    ["into an empty section", "a1", "B", "d1 d2 A a2 B a1 C c1"],
    ["to the end", "d1", "c1", "d2 A a1 a2 B C c1 d1"],
  ])("moves a question %s", (_case, item, afterId, expected) => {
    expect(ids(applyMove(FORM, item, afterId)).join(" ")).toBe(expected);
  });

  it.each([
    ["after another", "A", "B", "d1 d2 B A a1 a2 C c1"],
    [
      "after the whole section a question is in",
      "C",
      "a1",
      "d1 d2 A a1 a2 C c1 B",
    ],
    ["no higher than the details", "C", null, "d1 d2 C c1 A a1 a2 B"],
    ["to the end", "A", "c1", "d1 d2 B C c1 A a1 a2"],
  ])(
    "moves a section with its questions %s",
    (_case, item, afterId, expected) => {
      expect(ids(applyMove(FORM, item, afterId)).join(" ")).toBe(expected);
    }
  );

  it.each([
    ["a question after itself", "a1", "a1"],
    ["a question where it is", "a2", "a1"],
    ["a section after its own question", "A", "a2"],
  ])("leaves %s", (_case, item, afterId) => {
    expect(applyMove(FORM, item, afterId)).toEqual(FORM);
  });

  it("does not change the list it is given", () => {
    const before = form("d1", "d2");

    applyMove(before, "d1", "d2");

    expect(before).toEqual(form("d1", "d2"));
  });
});

describe("moveUp and moveDown", () => {
  it.each([
    ["up in its block", moveUp, "d2", null],
    ["up out of a section", moveUp, "a1", "d2"],
    ["up into an empty section", moveUp, "c1", "B"],
    ["down in its block", moveDown, "a1", "a2"],
    ["down into the next section", moveDown, "d2", "A"],
    ["down into an empty section", moveDown, "a2", "B"],
  ])("move a question one place %s", (_case, move, item, afterId) => {
    expect(move(FORM, item)).toEqual({ afterId });
  });

  it.each([
    ["the first question", moveUp, "d1"],
    ["the last question", moveDown, "c1"],
    ["the first section", moveUp, "A"],
    ["the last section", moveDown, "C"],
  ])("cannot move %s further", (_case, move, item) => {
    expect(move(FORM, item)).toBeNull();
  });

  it("cannot move the first section up when nothing is before it", () => {
    expect(moveUp(form("A", "a1", "B"), "A")).toBeNull();
  });

  // Several places come to the same thing for a section, so these check where it ends up.
  it.each([
    ["down", moveDown, "A", "d1 d2 B A a1 a2 C c1"],
    ["down past a full one", moveDown, "B", "d1 d2 A a1 a2 C c1 B"],
    ["up", moveUp, "C", "d1 d2 A a1 a2 C c1 B"],
    ["up to just under the details", moveUp, "B", "d1 d2 B A a1 a2 C c1"],
  ])(
    "move a section %s past the whole one beside it",
    (_case, move, item, expected) => {
      const found = move(FORM, item);

      expect(found).not.toBeNull();
      expect(ids(applyMove(FORM, item, found?.afterId ?? null)).join(" ")).toBe(
        expected
      );
    }
  );
});
