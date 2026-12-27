import type { FormItemSettings } from "./form-item";
import { MAX_OPTION_LENGTH, MAX_OPTIONS } from "./form-item";

export interface SkippedItem {
  label: string;
  reason: string;
}

// Another service's form as notcal would hold it.
export interface ImportedForm {
  items: FormItemSettings[];
  // The form's description, empty when it has none.
  message: string;
  skipped: SkippedItem[];
  title: string;
}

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
