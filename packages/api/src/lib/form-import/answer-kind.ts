import { FormItemKind } from "@bmc/models/form-item";
import { fitOptions } from "@bmc/models/imported-form";

// How a question is answered here, or why it cannot be.
export type AnswerKind =
  | { kind: FormItemKind; options: string[]; pattern?: string }
  | { reason: string };

export const FILE_UPLOAD: AnswerKind = {
  reason: "File uploads aren't supported",
};

export const UNSUPPORTED: AnswerKind = {
  reason: "This question type isn't supported",
};

export const choiceOf = (kind: FormItemKind, wanted: string[]): AnswerKind => {
  const options = fitOptions(wanted);

  return options.length === 0
    ? { reason: "It has no options" }
    : { kind, options };
};

const withLabel = (option: string, label: string): string =>
  label.trim() === "" ? option : `${option} (${label.trim()})`;

// One choice for each step, the first and last with what they mean.
export const scaleOf = (
  steps: string[],
  firstLabel: string,
  lastLabel: string
): AnswerKind =>
  choiceOf(
    FormItemKind.SingleChoice,
    steps.map((step, index) => {
      if (index === 0) {
        return withLabel(step, firstLabel);
      }

      return withLabel(step, index === steps.length - 1 ? lastLabel : "");
    })
  );
