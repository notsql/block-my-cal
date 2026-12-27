import { ANSWER_FORMATS } from "@bmc/models/answer-pattern";
import { FormItemKind } from "@bmc/models/form-item";

import type { AnswerKind } from "../form-import/answer-kind";
import {
  choiceOf,
  FILE_UPLOAD,
  scaleOf,
  UNSUPPORTED,
} from "../form-import/answer-kind";
import type { GoogleEntry } from "./schema";

export const GoogleType = {
  ShortText: 0,
  LongText: 1,
  Radio: 2,
  DropDown: 3,
  Checkboxes: 4,
  Scale: 5,
  TextBlock: 6,
  Grid: 7,
  Section: 8,
  Date: 9,
  Time: 10,
  Image: 11,
  Video: 12,
  FileUpload: 13,
  Rating: 18,
} as const;

const TEXT_RULE = 2;
const EMAIL_CHECK = 102;
const LINK_CHECK = 103;

const patternOf = ({ validation }: GoogleEntry): string => {
  const has = (check: number): boolean =>
    validation.some((rule) => rule[0] === TEXT_RULE && rule[1] === check);
  const format = ANSWER_FORMATS.find(
    ({ label }) =>
      (label === "Email" && has(EMAIL_CHECK)) ||
      (label === "Link" && has(LINK_CHECK))
  );

  return format?.pattern ?? "";
};

export const answerKind = (
  type: number | null,
  entry: GoogleEntry
): AnswerKind => {
  switch (type) {
    case GoogleType.ShortText: {
      return {
        kind: FormItemKind.ShortText,
        options: [],
        pattern: patternOf(entry),
      };
    }
    case GoogleType.LongText: {
      return { kind: FormItemKind.LongText, options: [] };
    }
    case GoogleType.Date:
    case GoogleType.Time: {
      return { kind: FormItemKind.ShortText, options: [] };
    }
    case GoogleType.Radio:
    case GoogleType.DropDown:
    case GoogleType.Rating: {
      return choiceOf(
        FormItemKind.SingleChoice,
        entry.options,
        entry.offersOther
      );
    }
    case GoogleType.Checkboxes: {
      return choiceOf(
        FormItemKind.MultiChoice,
        entry.options,
        entry.offersOther
      );
    }
    case GoogleType.Scale: {
      const [firstLabel = "", lastLabel = ""] = entry.labels;
      const steps = entry.options.filter((option) => option.trim() !== "");

      return scaleOf(steps, firstLabel, lastLabel);
    }
    case GoogleType.Grid: {
      return choiceOf(
        entry.takesSeveral
          ? FormItemKind.MultiChoice
          : FormItemKind.SingleChoice,
        entry.options
      );
    }
    case GoogleType.TextBlock: {
      return { reason: "Text blocks aren't supported" };
    }
    case GoogleType.Image: {
      return { reason: "Images aren't supported" };
    }
    case GoogleType.Video: {
      return { reason: "Videos aren't supported" };
    }
    case GoogleType.FileUpload: {
      return FILE_UPLOAD;
    }
    default: {
      return UNSUPPORTED;
    }
  }
};
