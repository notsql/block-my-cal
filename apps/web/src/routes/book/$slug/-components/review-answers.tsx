import type { FormItem } from "@bmc/models/form-item";

import type { Answers } from "@/components/booking/form-answers";
import { answerText, toFormAnswers } from "@/components/booking/form-answers";

export const ReviewAnswers = ({
  answers,
  questions,
}: {
  answers: Answers;
  questions: FormItem[];
}) => {
  // As they will be sent.
  const given = new Map(
    toFormAnswers(questions, answers).map(({ itemId, value }) => [
      itemId,
      answerText(value),
    ])
  );

  return questions.map(({ id, label }) => (
    <div className="flex flex-col gap-0.5" key={id}>
      <dt className="text-muted-foreground wrap-break-word">{label}</dt>
      <dd className="wrap-break-word whitespace-pre-line">
        {given.get(id) ?? (
          <span className="text-muted-foreground italic">No answer</span>
        )}
      </dd>
    </div>
  ));
};
