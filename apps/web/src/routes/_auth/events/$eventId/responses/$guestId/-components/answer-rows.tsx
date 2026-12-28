import type { GuestAnswer } from "@bmc/models/form-item";

import { answerText } from "@/components/booking/form-answers";

import { ResponseRow } from "./response-row";

// Questions, each with what the guest answered.
export const AnswerRows = ({ answers }: { answers: GuestAnswer[] }) => (
  <dl className="flex flex-col gap-5">
    {answers.map(({ itemId, label, value }) => (
      <ResponseRow key={itemId} label={label}>
        {value === null ? (
          <span className="text-muted-foreground">No answer</span>
        ) : (
          <span className="wrap-break-word whitespace-pre-line">
            {answerText(value)}
          </span>
        )}
      </ResponseRow>
    ))}
  </dl>
);
