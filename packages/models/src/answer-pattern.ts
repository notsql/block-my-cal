import { patternWays } from "./pattern-ways";

// The formats a short answer can be held to. Each is stored as a regex source string: one
// written here, or an organiser's own once patternProblem finds nothing wrong with it, so that
// no stored one can be broken or slow to run.

export const MAX_PATTERN_LENGTH = 200;

const MAX_WAYS = 500 ** 3;

// Each part of these matches only what the part before cannot, so none backtracks far.
export const ANSWER_FORMATS = [
  {
    label: "Email",
    message: "Enter an email address like name@example.com",
    pattern: String.raw`^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$`,
  },
  {
    label: "Phone number",
    message: "Enter a phone number like +65 9123 4567",
    pattern: String.raw`^\+?\d(?:[ -]?\d){6,14}$`,
  },
  {
    label: "Number",
    message: "Enter digits only",
    pattern: String.raw`^\d+$`,
  },
  {
    label: "Link",
    message: "Enter a link that starts with https://",
    pattern: String.raw`^https?://[^\s/?#.]+(?:\.[^\s/?#.]+)+(?:[/?#]\S*)?$`,
  },
] as const;

const LETTER = "[A-Za-z]";
const DIGIT = String.raw`\d`;

const EXAMPLE = /^[A-Za-z\d \-/._#]{1,50}$/u;
const EXAMPLE_RUN = /[A-Za-z]+|\d+|(?<sign>.)\k<sign>*/gu;
const IS_LETTER = /^[A-Za-z]/u;
const IS_DIGIT = /^\d/u;

const PATTERN_ENDS = /^\^|\$$/gu;
const PATTERN_RUN =
  /(?<sign>\[A-Za-z\]|\\d|\\\.|[ \-/_#])(?:\{(?<count>\d{1,2})\})?/gu;

const signFor = (run: string): string => {
  if (IS_LETTER.test(run)) {
    return LETTER;
  }

  if (IS_DIGIT.test(run)) {
    return DIGIT;
  }

  return run.startsWith(".") ? String.raw`\.` : run.charAt(0);
};

const exampleOf = (sign: string): string => {
  if (sign === LETTER) {
    return "A";
  }

  return sign === DIGIT ? "0" : sign.slice(-1);
};

// "A0000000A" → a letter, seven digits and a letter. Null when it is not a usable example.
export const patternFromExample = (example: string): string | null => {
  const trimmed = example.trim();

  if (!EXAMPLE.test(trimmed)) {
    return null;
  }

  const body = trimmed.replaceAll(EXAMPLE_RUN, (run) =>
    run.length === 1 ? signFor(run) : `${signFor(run)}{${run.length}}`
  );

  return `^${body}$`;
};

// The reverse. Null for a pattern that no example gives.
export const exampleFromPattern = (pattern: string): string | null => {
  const example = pattern
    .replaceAll(PATTERN_ENDS, "")
    .replaceAll(PATTERN_RUN, (_run, sign: string, count = "1") =>
      exampleOf(sign).repeat(Number(count))
    );

  return patternFromExample(example) === pattern ? example : null;
};

const formatOf = (pattern: string) =>
  ANSWER_FORMATS.find((format) => format.pattern === pattern);

const compiles = (pattern: string): boolean => {
  try {
    return new RegExp(pattern, "u") instanceof RegExp;
  } catch {
    return false;
  }
};

// What is wrong with an organiser's own regex, or null.
export const patternProblem = (pattern: string): string | null => {
  if (pattern.trim() === "") {
    return "Enter a regex";
  }

  if (pattern.length > MAX_PATTERN_LENGTH) {
    return `Keep the regex under ${MAX_PATTERN_LENGTH + 1} characters`;
  }

  if (!compiles(pattern)) {
    return "This isn't a valid regex";
  }

  if (patternWays(pattern) > MAX_WAYS) {
    return "This regex could be too slow. Avoid repeats inside repeats, like (a+)+";
  }

  return null;
};

// One made from a long example can be over the limit on length, but never slow.
export const isAnswerPattern = (pattern: string): boolean =>
  formatOf(pattern) !== undefined ||
  exampleFromPattern(pattern) !== null ||
  patternProblem(pattern) === null;

// The whole answer must match. An empty pattern takes anything.
export const matchesPattern = (pattern: string, value: string): boolean =>
  pattern === "" || new RegExp(`^(?:${pattern})$`, "u").test(value);

// What to say of an answer that does not match, with the organiser's own message if any.
export const patternMessage = (pattern: string, custom = ""): string => {
  const format = formatOf(pattern);

  if (format) {
    return format.message;
  }

  if (custom.trim() !== "") {
    return custom;
  }

  const example = exampleFromPattern(pattern);

  return example === null
    ? "Enter this in the format asked for"
    : `Enter it like ${example}`;
};
