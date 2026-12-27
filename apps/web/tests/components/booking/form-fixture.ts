import type { FormItem, FormItemKind } from "@bmc/models/form-item";

// One item of an event's form: an optional short text question unless told otherwise.
export const itemFixture = (overrides: Partial<FormItem> = {}): FormItem => ({
  description: "",
  id: "itm_01jh0000000000000000000001",
  kind: "short_text",
  label: "Student number",
  options: [],
  pattern: "",
  patternMessage: "",
  required: false,
  ...overrides,
});

const item =
  (number: number, kind: FormItemKind, label: string) =>
  (overrides: Partial<FormItem> = {}): FormItem =>
    itemFixture({
      id: `itm_01jh00000000000000000000${number}`,
      kind,
      label,
      ...overrides,
    });

// A letter, seven digits and a letter, as in A0123456X.
export const STUDENT_PATTERN = String.raw`^[A-Za-z]\d{7}[A-Za-z]$`;

// As an API from before answer formats sends it.
export const withoutPattern = <Item extends FormItem>({
  pattern: _pattern,
  patternMessage: _patternMessage,
  ...others
}: Item) => others as Item;

const DIETS = ["Vegan", "Halal", "No nuts"];

export const studentNumber = item(11, "short_text", "Student number");
export const motivation = item(12, "long_text", "Why robotics?");
export const year = (overrides: Partial<FormItem> = {}) =>
  item(
    13,
    "single_choice",
    "Year of study"
  )({
    options: ["First", "Second", "Third"],
    ...overrides,
  });
export const diet = (overrides: Partial<FormItem> = {}) =>
  item(14, "multi_choice", "Dietary needs")({ options: DIETS, ...overrides });
export const driver = item(15, "yes_no", "Can you drive?");

export const aboutYou = item(21, "section", "About you");
export const experience = item(22, "section", "Experience");
export const logistics = item(23, "section", "Logistics");
