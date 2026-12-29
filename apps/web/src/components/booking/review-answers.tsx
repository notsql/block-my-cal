import type { FormItem } from "@bmc/models/form-item";

import { AnswerRows } from "./answer-rows";
import type { Answers } from "./form-answers";
import { toGuestAnswers } from "./form-answers";

// Answers not sent yet, as they will be.
export const ReviewAnswers = ({
  answers,
  questions,
}: {
  answers: Answers;
  questions: FormItem[];
}) => <AnswerRows answers={toGuestAnswers(questions, answers)} />;
