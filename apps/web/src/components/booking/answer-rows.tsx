import type { GuestAnswer } from "@bmc/models/form-item";

import { answerText } from "./form-answers";
import { ResponseRow } from "./response-row";

// Questions, each with what the guest answered, for a list that may hold other rows too.
export const AnswerRows = ({ answers }: { answers: GuestAnswer[] }) =>
  answers.map(({ itemId, label, value }) => (
    <ResponseRow key={itemId} label={label}>
      {value === null ? (
        <span className="text-muted-foreground">No answer</span>
      ) : (
        <span className="wrap-break-word whitespace-pre-line">
          {answerText(value)}
        </span>
      )}
    </ResponseRow>
  ));
