import { matchesPattern, patternMessage } from "@bmc/models/answer-pattern";
import type {
  AnswerValue,
  FormAnswer,
  FormItem,
  GuestAnswer,
} from "@bmc/models/form-item";
import {
  FormItemKind,
  MAX_LONG_TEXT_LENGTH,
  MAX_SHORT_TEXT_LENGTH,
} from "@bmc/models/form-item";

import { ownAnswer } from "./own-answer";

const BLANK = "Answer this question";
const BLANK_OWN = "Enter your answer";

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
  kind === FormItemKind.LongText ? MAX_LONG_TEXT_LENGTH : MAX_SHORT_TEXT_LENGTH;

const lengthError = (kind: FormItemKind, text: string): string | null =>
  text.length > maxLength(kind)
    ? `Keep it under ${maxLength(kind)} characters`
    : null;

const answerError = (
  item: FormItem,
  value: AnswerValue | undefined
): string | null => {
  const { kind, pattern, required } = item;
  const own = ownAnswer(item, value);

  // Choosing Other promises an answer, even to an optional question.
  if (own !== undefined) {
    return isBlank(own) ? BLANK_OWN : lengthError(kind, own.trim());
  }

  if (isBlank(value)) {
    return required ? BLANK : null;
  }

  if (typeof value !== "string") {
    return null;
  }

  // Checked without the spaces around it, as the server does.
  const text = value.trim();
  const tooLong = lengthError(kind, text);

  if (tooLong !== null) {
    return tooLong;
  }

  return matchesPattern(pattern, text)
    ? null
    : patternMessage(pattern, item.patternMessage);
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
  item: FormItem,
  value: AnswerValue | undefined
): AnswerValue | undefined => {
  const { kind, options } = item;
  const own = ownAnswer(item, value);

  switch (kind) {
    case FormItemKind.ShortText:
    case FormItemKind.LongText:
      return typeof value === "string" ? value : undefined;
    case FormItemKind.SingleChoice:
      return typeof value === "string" &&
        (own !== undefined || options.includes(value))
        ? value
        : undefined;
    case FormItemKind.MultiChoice: {
      const picks = Array.isArray(value)
        ? value.filter((pick) => pick === own || options.includes(pick))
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

// Among several picks, the guest's own may be blank still, or repeat an option.
const withoutRepeats = (value: AnswerValue | undefined) =>
  Array.isArray(value)
    ? [...new Set(value.map((pick) => pick.trim()))].filter(
        (pick) => pick !== ""
      )
    : value;

export const toFormAnswers = (
  form: FormItem[],
  answers: Answers
): FormAnswer[] =>
  form.flatMap(({ id }) => {
    const value = withoutRepeats(answers[id]);

    return value === undefined || isBlank(value) ? [] : [{ itemId: id, value }];
  });

// Every question, answered or not.
export const toGuestAnswers = (
  questions: FormItem[],
  answers: Answers
): GuestAnswer[] => {
  const given = new Map(
    toFormAnswers(questions, answers).map(({ itemId, value }) => [
      itemId,
      value,
    ])
  );

  return questions.map(({ id, kind, label }) => ({
    itemId: id,
    kind,
    label,
    value: given.get(id) ?? null,
  }));
};
