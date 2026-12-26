import type { FormAnswer, FormItem } from "@bmc/models/form-item";

import { answerText } from "@/components/booking/form-answers";

// What the guest answered, in the form's order.
export const AnswersSummary = ({
  answers,
  form,
}: {
  answers: FormAnswer[];
  form: FormItem[];
}) => {
  const given = form.flatMap(({ id, label }) => {
    const answer = answers.find(({ itemId }) => itemId === id);

    return answer === undefined
      ? []
      : [{ id, label, text: answerText(answer.value) }];
  });

  if (given.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-muted-foreground text-sm font-medium">
        Your answers
      </h3>
      <dl className="flex flex-col gap-3 text-sm">
        {given.map(({ id, label, text }) => (
          <div className="flex flex-col gap-0.5" key={id}>
            <dt className="font-medium wrap-break-word">{label}</dt>
            <dd className="wrap-break-word whitespace-pre-line">{text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
