import { FormItemKind, MAX_OPTIONS } from "@bmc/models/form-item";
import { fitOptions } from "@bmc/models/imported-form";

import type { GoogleChoice, GoogleQuestion } from "./google-schema";

// How a question is answered here, or why it cannot be.
export type AnswerKind =
  | { allowOther?: boolean; kind: FormItemKind; options: string[] }
  | { reason: string };

const OTHER = "Other";

export const UNSUPPORTED: AnswerKind = {
  reason: "This question type isn't supported",
};

const CHOICE_KINDS: Partial<Record<string, FormItemKind>> = {
  RADIO: FormItemKind.SingleChoice,
  DROP_DOWN: FormItemKind.SingleChoice,
  CHECKBOX: FormItemKind.MultiChoice,
};

const choiceOf = (kind: FormItemKind, wanted: string[]): AnswerKind => {
  const options = fitOptions(wanted);

  return options.length === 0
    ? { reason: "It has no options" }
    : { kind, options };
};

// Also takes an answer of the guest's own, which notcal calls Other, so no option is. With
// nothing else to choose it becomes a plain option, as a choice needs one.
const withOther = (kind: FormItemKind, answer: AnswerKind): AnswerKind => {
  const options =
    "options" in answer
      ? answer.options.filter((option) => option !== OTHER)
      : [];

  return options.length === 0
    ? { kind, options: [OTHER] }
    : { allowOther: true, kind, options };
};

export const googleChoiceKind = ({
  options,
  type = "",
}: GoogleChoice): AnswerKind => {
  const kind = CHOICE_KINDS[type];

  if (kind === undefined) {
    return UNSUPPORTED;
  }

  const written = options.filter(({ isOther }) => !isOther);
  const answer = choiceOf(
    kind,
    written.map(({ value }) => value)
  );

  return written.length === options.length ? answer : withOther(kind, answer);
};

// No longer than the options there is room for, whatever Google says.
const wholeNumbers = (low: number, high: number): number[] =>
  Array.from(
    { length: Math.min(Math.max(high - low + 1, 0), MAX_OPTIONS) },
    (_, index) => low + index
  );

const withLabel = (number: number, label: string): string =>
  label.trim() === "" ? String(number) : `${number} (${label.trim()})`;

const scaleKind = ({
  high,
  highLabel,
  low,
  lowLabel,
}: NonNullable<GoogleQuestion["scaleQuestion"]>): AnswerKind =>
  choiceOf(
    FormItemKind.SingleChoice,
    wholeNumbers(low, high).map((number) => {
      if (number === low) {
        return withLabel(number, lowLabel);
      }

      return withLabel(number, number === high ? highLabel : "");
    })
  );

export const answerKind = (question: GoogleQuestion): AnswerKind => {
  if (question.textQuestion) {
    return {
      kind: question.textQuestion.paragraph
        ? FormItemKind.LongText
        : FormItemKind.ShortText,
      options: [],
    };
  }

  if (question.choiceQuestion) {
    return googleChoiceKind(question.choiceQuestion);
  }

  if (question.scaleQuestion) {
    return scaleKind(question.scaleQuestion);
  }

  if (question.ratingQuestion) {
    return choiceOf(
      FormItemKind.SingleChoice,
      wholeNumbers(1, question.ratingQuestion.ratingScaleLevel).map(String)
    );
  }

  if (question.dateQuestion || question.timeQuestion) {
    return { kind: FormItemKind.ShortText, options: [] };
  }

  if (question.fileUploadQuestion) {
    return { reason: "File uploads aren't supported" };
  }

  return UNSUPPORTED;
};
