import { FormItemKind, MAX_OPTIONS } from "@bmc/models/form-item";
import { fitOptions } from "@bmc/models/imported-form";

import type { MicrosoftQuestion } from "./schema";

// How a question is answered here, or why it cannot be.
export type AnswerKind =
  { kind: FormItemKind; options: string[] } | { reason: string };

const MULTIPLE_ANSWERS = 2;
const MAX_NPS = 10;

export const choiceOf = (kind: FormItemKind, wanted: string[]): AnswerKind => {
  const options = fitOptions(wanted);

  return options.length === 0
    ? { reason: "It has no options" }
    : { kind, options };
};

const withLabel = (number: number, label: string): string =>
  label.trim() === "" ? String(number) : `${number} (${label.trim()})`;

const scaleKind = (
  low: number,
  high: number,
  { LeftDescription, RightDescription }: MicrosoftQuestion["questionInfo"]
): AnswerKind => {
  // No longer than the options there is room for, whatever Microsoft says.
  const length = Math.min(Math.max(high - low + 1, 0), MAX_OPTIONS);
  const options = Array.from({ length }, (_, index) => {
    const number = low + index;

    if (number === low) {
      return withLabel(number, LeftDescription);
    }

    return withLabel(number, number === high ? RightDescription : "");
  });

  return choiceOf(FormItemKind.SingleChoice, options);
};

export const answerKind = ({
  questionInfo: info,
  type,
}: MicrosoftQuestion): AnswerKind => {
  switch (type) {
    case "Question.TextField": {
      return {
        kind: info.Multiline ? FormItemKind.LongText : FormItemKind.ShortText,
        options: [],
      };
    }
    case "Question.Choice": {
      return choiceOf(
        info.ChoiceType === MULTIPLE_ANSWERS
          ? FormItemKind.MultiChoice
          : FormItemKind.SingleChoice,
        [
          ...info.Choices.map(({ Description }) => Description),
          ...(info.AllowOtherAnswer ? ["Other"] : []),
        ]
      );
    }
    case "Question.Rating": {
      return scaleKind(1, info.Length, info);
    }
    case "Question.NPS": {
      return scaleKind(0, MAX_NPS, info);
    }
    case "Question.DateTime": {
      return { kind: FormItemKind.ShortText, options: [] };
    }
    case "Question.FileUpload": {
      return { reason: "File uploads aren't supported" };
    }
    case "Question.Ranking": {
      return { reason: "Ranking isn't supported" };
    }
    default: {
      return { reason: "This question type isn't supported" };
    }
  }
};
