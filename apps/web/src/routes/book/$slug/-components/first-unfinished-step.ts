import type { FormItem } from "@bmc/models/form-item";

import type { Answers } from "@/components/booking/form-answers";
import { answerErrors } from "@/components/booking/form-answers";

import type { BookingStep } from "./form-steps";
import { StepId } from "./form-steps";

export interface Given {
  answers: Answers;
  name: string;
  teamIds: string[];
}

// The first step with something required and missing, or an answer that will not do. The times
// come last: whether there are any is known only once those on offer have loaded.
export const firstUnfinishedStep = (
  steps: BookingStep[],
  details: FormItem[],
  { answers, name, teamIds }: Given
): string => {
  const hasProblem = (items: FormItem[]): boolean =>
    Object.keys(answerErrors(items, answers)).length > 0;

  const unfinished = steps.find(({ id, part }) => {
    if (id === StepId.Details) {
      return name.trim() === "" || hasProblem(details);
    }

    if (id === StepId.Teams) {
      return teamIds.length === 0;
    }

    return part !== undefined && hasProblem(part.questions);
  });

  return unfinished?.id ?? StepId.Times;
};
