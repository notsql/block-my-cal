import type { FormItem, GuestAnswer } from "@bmc/models/form-item";

import { formSections } from "@/components/booking/form-answers";

export interface AnswerGroup {
  answers: GuestAnswer[];
  id: string;
  label: string;
}

const answersTo = (
  questions: FormItem[],
  answers: GuestAnswer[]
): GuestAnswer[] =>
  questions.flatMap(({ id }) => answers.filter(({ itemId }) => itemId === id));

// Answers under the form's sections. Loose ones come before the first section, or belong to a
// question the form loaded here doesn't have.
export const groupAnswers = (
  form: FormItem[],
  answers: GuestAnswer[]
): { groups: AnswerGroup[]; loose: GuestAnswer[] } => {
  const { details, sections } = formSections(form);
  const formIds = new Set(form.map(({ id }) => id));

  const loose = [
    ...answersTo(details, answers),
    ...answers.filter(({ itemId }) => !formIds.has(itemId)),
  ];
  const groups = sections
    .map(({ questions, section }) => ({
      answers: answersTo(questions, answers),
      id: section.id,
      label: section.label,
    }))
    .filter((group) => group.answers.length > 0);

  return { groups, loose };
};
