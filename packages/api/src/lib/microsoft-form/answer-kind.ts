import { FormItemKind, MAX_OPTIONS } from "@bmc/models/form-item";

import type { AnswerKind } from "../form-import/answer-kind";
import {
  choiceOf,
  FILE_UPLOAD,
  scaleOf,
  UNSUPPORTED,
} from "../form-import/answer-kind";
import type { MicrosoftQuestion } from "./schema";

const MULTIPLE_ANSWERS = 2;
const MAX_NPS = 10;

const scaleKind = (
  low: number,
  high: number,
  { LeftDescription, RightDescription }: MicrosoftQuestion["questionInfo"]
): AnswerKind => {
  // No longer than the options there is room for, whatever Microsoft says.
  const length = Math.min(Math.max(high - low + 1, 0), MAX_OPTIONS);
  const numbers = Array.from({ length }, (_, index) => low + index);

  return scaleOf(
    numbers.map(String),
    LeftDescription,
    numbers.at(-1) === high ? RightDescription : ""
  );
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
      return FILE_UPLOAD;
    }
    case "Question.Ranking": {
      return { reason: "Ranking isn't supported" };
    }
    default: {
      return UNSUPPORTED;
    }
  }
};
