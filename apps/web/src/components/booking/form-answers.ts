import { matchesPattern, patternMessage } from "@bmc/models/answer-pattern";
import type { AnswerValue, FormAnswer, FormItem } from "@bmc/models/form-item";
import {
  FormItemKind,
  MAX_LONG_TEXT_LENGTH,
  MAX_SHORT_TEXT_LENGTH,
} from "@bmc/models/form-item";

import { itemPattern, itemPatternMessage } from "./item-pattern";

const BLANK = "Answer this question";

export type Answers = Record<string, AnswerValue>;

export interface FormSection<Item extends FormItem = FormItem> {
  questions: Item[];
  section: Item;
}

// Questions before the first section belong with the guest's details.
export const formSections = <Item extends FormItem>(
  form: Item[]
): { details: Item[]; sections: FormSection<Item>[] } => {
  const details: Item[] = [];
  const sections: FormSection<Item>[] = [];

  for (const item of form) {
    if (item.kind === FormItemKind.Section) {
      sections.push({ section: item, questions: [] });
      continue;
    }

    (sections.at(-1)?.questions ?? details).push(item);
  }

  return { details, sections };
};

export const hasQuestions = (form: FormItem[]): boolean =>
  form.some(({ kind }) => kind !== FormItemKind.Section);

// An answer as it reads on the page.
export const answerText = (value: AnswerValue): string => {
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  return Array.isArray(value) ? value.join(", ") : value;
};

// `false` is an answer.
const isBlank = (value: AnswerValue | undefined): boolean => {
  if (typeof value === "string") {
    return value.trim() === "";
  }

  return value === undefined || (Array.isArray(value) && value.length === 0);
};

const maxLength = (kind: FormItemKind): number =>
  kind === FormItemKind.ShortText
    ? MAX_SHORT_TEXT_LENGTH
    : MAX_LONG_TEXT_LENGTH;

const answerError = (
  item: FormItem,
  value: AnswerValue | undefined
): string | null => {
  const { kind, required } = item;

  if (isBlank(value)) {
    return required ? BLANK : null;
  }

  if (typeof value !== "string") {
    return null;
  }

  // Checked without the spaces around it, as the server does.
  const text = value.trim();
  const pattern = itemPattern(item);

  if (text.length > maxLength(kind)) {
    return `Keep it under ${maxLength(kind)} characters`;
  }

  return matchesPattern(pattern, text)
    ? null
    : patternMessage(pattern, itemPatternMessage(item));
};

export const answerErrors = (
  items: FormItem[],
  answers: Answers
): Record<string, string> =>
  Object.fromEntries(
    items.flatMap((item) => {
      const error = answerError(item, answers[item.id]);

      return error === null ? [] : [[item.id, error]];
    })
  );

// What is left of an answer once its question may have changed; undefined when nothing is.
const fittingValue = (
  { kind, options }: FormItem,
  value: AnswerValue | undefined
): AnswerValue | undefined => {
  switch (kind) {
    case FormItemKind.ShortText:
    case FormItemKind.LongText:
      return typeof value === "string" ? value : undefined;
    case FormItemKind.SingleChoice:
      return typeof value === "string" && options.includes(value)
        ? value
        : undefined;
    case FormItemKind.MultiChoice: {
      const picks = Array.isArray(value)
        ? value.filter((pick) => options.includes(pick))
        : [];

      return picks.length === 0 ? undefined : picks;
    }
    case FormItemKind.YesNo:
      return typeof value === "boolean" ? value : undefined;
    default:
      return undefined;
  }
};

// Only the answers that the form, as it is now, can show.
export const fittingAnswers = (
  form: FormItem[],
  answers: Record<string, AnswerValue | undefined>
): Answers =>
  Object.fromEntries(
    form.flatMap((item) => {
      const value = fittingValue(item, answers[item.id]);

      return value === undefined ? [] : [[item.id, value]];
    })
  );

export const fromFormAnswers = (
  form: FormItem[],
  saved: FormAnswer[]
): Answers =>
  fittingAnswers(
    form,
    Object.fromEntries(saved.map(({ itemId, value }) => [itemId, value]))
  );

export const toFormAnswers = (
  form: FormItem[],
  answers: Answers
): FormAnswer[] =>
  form.flatMap(({ id }) => {
    const value = answers[id];

    return value === undefined || isBlank(value) ? [] : [{ itemId: id, value }];
  });
