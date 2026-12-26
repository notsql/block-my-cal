import {
  ANSWER_FORMATS,
  exampleFromPattern,
  patternFromExample,
} from "@bmc/models/answer-pattern";

// What the editor picks from: a ready-made format goes by its pattern.
export const ANY_TEXT = "any";
export const CUSTOM = "custom";

export const FORMAT_CHOICES = [
  { value: ANY_TEXT, label: "Any text" },
  ...ANSWER_FORMATS.map(({ label, pattern }) => ({ value: pattern, label })),
  { value: CUSTOM, label: "Custom" },
];

export interface FormatDraft {
  // Only used for a custom format.
  example: string;
  format: string;
}

export const formatDraft = (pattern: string): FormatDraft => {
  if (pattern === "") {
    return { format: ANY_TEXT, example: "" };
  }

  const example = exampleFromPattern(pattern);

  return example === null
    ? { format: pattern, example: "" }
    : { format: CUSTOM, example };
};

// Null when the example for a custom format is of no use.
export const draftPattern = ({
  example,
  format,
}: FormatDraft): string | null => {
  if (format === CUSTOM) {
    return patternFromExample(example);
  }

  return format === ANY_TEXT ? "" : format;
};

// A format in a word or two; empty for any text.
export const formatName = (pattern: string): string => {
  if (pattern === "") {
    return "";
  }

  const preset = ANSWER_FORMATS.find((format) => format.pattern === pattern);

  return preset?.label ?? `like ${exampleFromPattern(pattern)}`;
};
