import {
  ANSWER_FORMATS,
  exampleFromPattern,
  isAnswerPattern,
  matchesPattern,
  patternFromExample,
  patternMessage,
  patternProblem,
} from "@bmc/models/answer-pattern";
import { describe, expect, it } from "vitest";

const STUDENT = String.raw`^[A-Za-z]\d{7}[A-Za-z]$`;
const EXAMPLE_CASES = [
  "A0000000A",
  "A",
  "0",
  "AA-000",
  "00/00/0000",
  "A.A_A#0 0",
  "0--0",
  "0".repeat(50),
  "A0".repeat(25),
];
// Generous, so that only a pattern that runs away is too slow.
const LIMIT_MS = 500;

const patternOf = (label: string): string => {
  const format = ANSWER_FORMATS.find((preset) => preset.label === label);

  if (format === undefined) {
    throw new Error(`No format is called "${label}"`);
  }

  return format.pattern;
};

const fromExample = (example: string): string => {
  const pattern = patternFromExample(example);

  if (pattern === null) {
    throw new Error(`"${example}" gave no pattern`);
  }

  return pattern;
};

describe("ANSWER_FORMATS", () => {
  it("offers four, in order, each saying what to enter", () => {
    expect(
      ANSWER_FORMATS.map(({ label, message }) => [label, message])
    ).toEqual([
      ["Email", "Enter an email address like name@example.com"],
      ["Phone number", "Enter a phone number like +65 9123 4567"],
      ["Number", "Enter digits only"],
      ["Link", "Enter a link that starts with https://"],
    ]);
  });

  it.each([
    ["Email", "name@example.com"],
    ["Email", "grace.hopper+club@mail.example.co.uk"],
    ["Phone number", "+65 9123 4567"],
    ["Phone number", "91234567"],
    ["Phone number", "+1-202-555-0143"],
    ["Phone number", "1234567"],
    ["Phone number", "123456789012345"],
    ["Number", "0"],
    ["Number", "0042"],
    ["Link", "https://example.com"],
    ["Link", "http://example.com"],
    ["Link", "https://www.example.co.uk/cv/grace?page=1#top"],
  ])("%s takes %s", (label, value) => {
    expect(matchesPattern(patternOf(label), value)).toBe(true);
  });

  it.each([
    ["Email", "grace"],
    ["Email", "grace@"],
    ["Email", "@example.com"],
    ["Email", "grace@example"],
    ["Email", "grace hopper@example.com"],
    ["Email", "grace@home@example.com"],
    ["Email", "grace@example.com or ada@example.com"],
    ["Phone number", "123456"],
    ["Phone number", "1234567890123456"],
    ["Phone number", "9123  4567"],
    ["Phone number", "9123--4567"],
    ["Phone number", "9123 4567-"],
    ["Phone number", "-9123 4567"],
    ["Phone number", "++65 9123 4567"],
    ["Phone number", "65+9123 4567"],
    ["Phone number", "9123 4567 ext 8"],
    ["Number", "-1"],
    ["Number", "1.5"],
    ["Number", "1 000"],
    ["Number", "12a"],
    ["Link", "example.com"],
    ["Link", "ftp://example.com"],
    ["Link", "https://"],
    ["Link", "https://localhost"],
    ["Link", "https://example.com/my cv"],
    ["Link", "see https://example.com"],
    ["Link", "javascript:alert(1)"],
  ])("%s refuses %s", (label, value) => {
    expect(matchesPattern(patternOf(label), value)).toBe(false);
  });

  // Each nearly fits a format, over and over, then fails at the very end. The short ones come
  // first: a pattern that runs away is caught on those, before one that would never finish.
  it.each(["Email", "Phone number", "Number", "Link"])(
    "%s is quick to refuse hostile text",
    (label) => {
      const pattern = patternOf(label);
      const starts = ["", "a@", "a@a", "+", "https://", "https://a"];
      const repeated = [
        "a",
        "1",
        "a.",
        ".a",
        "1 ",
        "1-",
        "@",
        "a@",
        "/",
        "-",
        " ",
      ];

      for (const length of [16, 20, 24, 28, 500]) {
        const started = performance.now();

        for (const start of starts) {
          for (const part of repeated) {
            const text = `${start}${part.repeat(length)}`;
            matchesPattern(pattern, `${text.slice(0, length - 2)} !`);
          }
        }

        expect(performance.now() - started).toBeLessThan(LIMIT_MS);
      }
    }
  );
});

describe("patternFromExample", () => {
  it.each([
    ["A0000000A", STUDENT],
    ["b7654321y", STUDENT],
    ["  A0000000A ", STUDENT],
    ["AB12", String.raw`^[A-Za-z]{2}\d{2}$`],
    ["A0", String.raw`^[A-Za-z]\d$`],
  ])("reads %s", (example, pattern) => {
    expect(patternFromExample(example)).toBe(pattern);
  });

  it.each([
    ["AA-000", "xy-123", ["xy123", "xy-12", "xy_123", "xy-1234", "12-123"]],
    ["00/00/0000", "31/12/2027", ["31-12-2027", "1/12/2027"]],
    ["A.0", "b.7", ["bx7", "b7"]],
    ["A_0#0", "b_7#7", ["b-7#7", "b_77"]],
    ["0 0", "1 2", ["12", "1-2", "1  2"]],
    ["0--0", "1--2", ["1-2", "1---2"]],
  ])("makes %s take %s and nothing else", (example, fits, others) => {
    const pattern = fromExample(example);

    expect(matchesPattern(pattern, fits)).toBe(true);
    for (const other of others) {
      expect(matchesPattern(pattern, other)).toBe(false);
    }
  });

  it.each([
    ["nothing", ""],
    ["only spaces", "   "],
    ["51 characters", "0".repeat(51)],
    ["a bracket", "(00)"],
    ["a plus", "+65"],
    ["regex signs", "A*"],
    ["a backslash", String.raw`\d`],
    ["an accented letter", "é1"],
    ["a line break", "A\n0"],
  ])("gives nothing for %s", (_case, example) => {
    expect(patternFromExample(example)).toBeNull();
  });

  it("counts 50 characters once trimmed", () => {
    expect(patternFromExample(` ${"0".repeat(50)} `)).toBe(
      String.raw`^\d{50}$`
    );
  });
});

describe("exampleFromPattern", () => {
  it.each(EXAMPLE_CASES)("gives back %s", (example) => {
    expect(exampleFromPattern(fromExample(example))).toBe(example);
  });

  it("writes any letter as A and any digit as 0", () => {
    expect(exampleFromPattern(fromExample("xY-19"))).toBe("AA-00");
  });

  it.each(ANSWER_FORMATS)("has none for $label", ({ pattern }) => {
    expect(exampleFromPattern(pattern)).toBeNull();
  });

  // The last few mean what one of ours could, but are not how it would be written.
  it.each([
    "",
    "[",
    "^.*$",
    String.raw`\d{7}`,
    String.raw`^\d{51}$`,
    String.raw`^\d{1}$`,
    String.raw`^\d\d$`,
    String.raw`^\d{2}\d{3}$`,
  ])("has none for %s", (pattern) => {
    expect(exampleFromPattern(pattern)).toBeNull();
  });
});

describe("isAnswerPattern", () => {
  it.each(ANSWER_FORMATS)("knows $label", ({ pattern }) => {
    expect(isAnswerPattern(pattern)).toBe(true);
  });

  it.each(EXAMPLE_CASES)("knows the pattern of %s", (example) => {
    expect(isAnswerPattern(fromExample(example))).toBe(true);
  });

  it.each(["", "[", "(a+)+$"])("does not know %s", (pattern) => {
    expect(isAnswerPattern(pattern)).toBe(false);
  });
});

describe("patternProblem", () => {
  it.each([
    String.raw`[A-Z]\d{7}[A-Z]`,
    String.raw`^A\d+$`,
    String.raw`(IS|CS)\d{3}`,
    String.raw`\d+-\d+-\d+`,
    String.raw`[A-Za-z .]+@smu\.edu\.sg`,
    "(?:Y1|Y2|Y3|Y4|Y5|Y6|Y7|Y8|Y9|Z1|Z2|Z3)",
  ])("accepts %s", (pattern) => {
    expect(patternProblem(pattern)).toBeNull();
    expect(isAnswerPattern(pattern)).toBe(true);
  });

  it.each([
    "(a+)+",
    "(a|a)*",
    "(a?){30}",
    `${"a?".repeat(30)}a{30}`,
    ".*a.*b.*c.*d",
    String.raw`(.+)\1`,
    "((a{1,9}){1,9}){1,9}",
  ])("refuses %s, which could be slow", (pattern) => {
    expect(patternProblem(pattern)).toBe(
      "This regex could be too slow. Avoid repeats inside repeats, like (a+)+"
    );
    expect(isAnswerPattern(pattern)).toBe(false);
  });
});

describe("matchesPattern", () => {
  it.each(["", "Anything at all", "\n"])(
    "takes %j without a pattern",
    (value) => {
      expect(matchesPattern("", value)).toBe(true);
    }
  );

  it("matches the whole answer", () => {
    expect(matchesPattern(STUDENT, "A0123456X")).toBe(true);
    expect(matchesPattern(STUDENT, "A0123456X\n")).toBe(false);
    expect(matchesPattern(STUDENT, "A0123456XY")).toBe(false);
    expect(matchesPattern(STUDENT, "AA0123456X")).toBe(false);
  });

  it.each([
    [
      String.raw`[A-Z]\d{7}`,
      "A0123456",
      ["xA0123456", "A01234567", "A0123456\n"],
    ],
    [String.raw`^[A-Z]\d{7}$`, "A0123456", ["xA0123456", "A01234567"]],
    ["A|B", "A", ["AB", "Ax", "xA", ""]],
    ["A|B", "B", ["AB", "Bx", "xB", ""]],
  ])("holds the whole answer to %s, taking %s", (pattern, fits, others) => {
    expect(matchesPattern(pattern, fits)).toBe(true);
    for (const other of others) {
      expect(matchesPattern(pattern, other)).toBe(false);
    }
  });
});

describe("patternMessage", () => {
  it.each(ANSWER_FORMATS)("is the format's own for $label", (format) => {
    expect(patternMessage(format.pattern)).toBe(format.message);
  });

  it("gives the example of a custom one", () => {
    expect(patternMessage(STUDENT)).toBe("Enter it like A0000000A");
    expect(patternMessage(fromExample("xy-12"))).toBe("Enter it like AA-00");
  });
});
