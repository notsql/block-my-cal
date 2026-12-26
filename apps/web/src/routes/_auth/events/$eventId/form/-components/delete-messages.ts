import type { FormItemView } from "@bmc/models/form-item";

const NO_UNDO = "This can't be undone.";

const answersGo = (count: number): string =>
  count === 1
    ? "1 guest's answer will be deleted too."
    : `${count} guests' answers will be deleted too.`;

const questionsGo = (count: number): string =>
  count === 1
    ? "Its 1 question will be deleted."
    : `Its ${count} questions will be deleted.`;

export const deleteQuestionText = ({ answerCount }: FormItemView): string =>
  [...(answerCount > 0 ? [answersGo(answerCount)] : []), NO_UNDO].join(" ");

export const deleteSectionText = (questions: FormItemView[]): string =>
  [
    ...(questions.length > 0 ? [questionsGo(questions.length)] : []),
    ...(questions.some(({ answerCount }) => answerCount > 0)
      ? ["Guests' answers to them will be deleted too."]
      : []),
    NO_UNDO,
  ].join(" ");
