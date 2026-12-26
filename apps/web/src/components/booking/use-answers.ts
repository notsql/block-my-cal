import type { AnswerValue, FormAnswer, FormItem } from "@bmc/models/form-item";
import { useState } from "react";

import { answerErrors, fittingAnswers, fromFormAnswers } from "./form-answers";

// A guest's answers while they fill in the form, and what is wrong with them.
export const useAnswers = (form: FormItem[], saved: FormAnswer[] = []) => {
  const [given, setGiven] = useState<Record<string, AnswerValue | undefined>>(
    () => fromFormAnswers(form, saved)
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  // The organiser can change the form meanwhile: nothing it no longer shows may be sent.
  const answers = fittingAnswers(form, given);

  const change = (itemId: string, value: AnswerValue | undefined) => {
    setGiven((current) => ({ ...current, [itemId]: value }));
    setErrors(({ [itemId]: _cleared, ...others }) => others);
  };

  // Says what is wrong beside each question; true when nothing is.
  const check = (items: FormItem[]): boolean => {
    const found = answerErrors(items, answers);
    setErrors(found);

    return Object.keys(found).length === 0;
  };

  return { answers, change, check, errors };
};

export type AnswersState = ReturnType<typeof useAnswers>;
