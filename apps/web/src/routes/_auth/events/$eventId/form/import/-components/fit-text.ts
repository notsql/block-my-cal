import { MAX_OPTION_LENGTH, MAX_OPTIONS } from "@bmc/models/form-item";

// Half of an emoji or other wide character, which the database would refuse.
const CUT_CHARACTER = /\p{Surrogate}$/u;

export const fitText = (text: string, max: number): string =>
  text.trim().slice(0, max).replace(CUT_CHARACTER, "").trim();

export const fitOptions = (options: string[]): string[] => {
  const fitted = options
    .map((option) => fitText(option, MAX_OPTION_LENGTH))
    .filter(Boolean);

  return [...new Set(fitted)].slice(0, MAX_OPTIONS);
};
