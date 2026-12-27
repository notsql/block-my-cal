import { ANSWER_FORMATS, exampleFromPattern } from "@bmc/models/answer-pattern";

// What the editor picks from: a ready-made format goes by its pattern.
export const ANY_TEXT = "any";
export const CUSTOM = "custom";

export const FORMAT_CHOICES = [
  { value: ANY_TEXT, label: "Any text" },
  ...ANSWER_FORMATS.map(({ label, pattern }) => ({ value: pattern, label })),
  { value: CUSTOM, label: "Custom" },
];

export interface FormatDraft {
  format: string;
  // Only used for a custom format.
  regex: string;
}

const presetOf = (pattern: string) =>
  ANSWER_FORMATS.find((format) => format.pattern === pattern);

export const formatDraft = (pattern: string): FormatDraft => {
  if (pattern === "") {
    return { format: ANY_TEXT, regex: "" };
  }

  return presetOf(pattern) === undefined
    ? { format: CUSTOM, regex: pattern }
    : { format: pattern, regex: "" };
};

export const draftPattern = ({ format, regex }: FormatDraft): string => {
  if (format === CUSTOM) {
    return regex;
  }

  return format === ANY_TEXT ? "" : format;
};

// A format in a word or two; empty for any text.
export const formatName = (pattern: string): string => {
  if (pattern === "") {
    return "";
  }

  const preset = presetOf(pattern);

  if (preset !== undefined) {
    return preset.label;
  }

  const example = exampleFromPattern(pattern);

  return example === null ? "custom format" : `like ${example}`;
};
