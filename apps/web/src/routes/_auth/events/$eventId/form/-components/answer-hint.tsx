import { FormItemKind } from "@bmc/models/form-item";
import { Input } from "@bmc/ui/components/input";
import { Textarea } from "@bmc/ui/components/textarea";
import { useId } from "react";

import { QuestionControl } from "@/components/booking/question-control";

const YES_NO_QUESTION = {
  id: "",
  kind: FormItemKind.YesNo,
  label: "",
  description: "",
  options: [],
  pattern: "",
  required: false,
};

const doNothing = () => undefined;

// What guests get to answer with, for a type with nothing to set up.
export const AnswerHint = ({ kind }: { kind: FormItemKind }) => {
  const id = useId();

  if (kind === FormItemKind.YesNo) {
    return (
      <div aria-hidden="true" inert>
        <QuestionControl
          describedBy={undefined}
          id={id}
          invalid={false}
          item={YES_NO_QUESTION}
          labelId={`${id}-label`}
          onChange={doNothing}
          value={undefined}
        />
      </div>
    );
  }

  return (
    <div aria-hidden="true">
      {kind === FormItemKind.LongText ? (
        <Textarea disabled placeholder="Guests type a longer answer here" />
      ) : (
        <Input
          disabled
          placeholder="Guests type a short answer here"
          type="text"
        />
      )}
    </div>
  );
};
