import type { AnswerValue } from "@bmc/models/form-item";
import { Button } from "@bmc/ui/components/button";
import { RadioGroup, RadioGroupItem } from "@bmc/ui/components/radio-group";
import { useRef, useState } from "react";

import { ChoiceOption } from "./choice-option";
import { OtherText } from "./other-text";

// The radios go by their place, so that no option can be taken for Other.
const OTHER = -1;

export const OneChoice = ({
  allowOther = false,
  choices,
  describedBy,
  id,
  invalid,
  labelId,
  onChange,
  question,
  required,
  value,
}: {
  allowOther?: boolean;
  choices: { label: string; value: string | boolean }[];
  describedBy: string | undefined;
  id: string;
  invalid: boolean;
  labelId: string;
  onChange: (value: string | boolean | undefined) => void;
  question: string;
  required: boolean;
  value: AnswerValue | undefined;
}) => {
  const group = useRef<HTMLDivElement>(null);
  // What was typed here, which may read the same as an option.
  const [typed, setTyped] = useState<string | null>(null);
  const place = choices.findIndex((choice) => choice.value === value);
  const own =
    allowOther && typeof value === "string" && (place < 0 || value === typed)
      ? value
      : undefined;
  const picked = place < 0 ? null : place;

  const changeOwn = (text: string) => {
    setTyped(text);
    onChange(text);
  };

  const pick = (next: number) => {
    if (next === OTHER) {
      changeOwn("");
      return;
    }

    setTyped(null);
    onChange(choices[next]?.value);
  };

  // The button goes once there is nothing to clear, so focus moves to the choices.
  const clear = () => {
    setTyped(null);
    onChange(undefined);
    group.current?.querySelector<HTMLElement>("[role=radio]")?.focus();
  };

  return (
    <>
      <RadioGroup
        aria-describedby={describedBy}
        aria-invalid={invalid}
        aria-labelledby={labelId}
        className="text-foreground gap-3"
        onValueChange={pick}
        ref={group}
        required={required}
        // Null, not undefined, so that it stays controlled while unanswered.
        value={own === undefined ? picked : OTHER}
      >
        {choices.map((choice, index) => {
          const optionId = `${id}-${index}`;

          return (
            <ChoiceOption id={optionId} key={choice.label} label={choice.label}>
              <RadioGroupItem
                aria-invalid={invalid && own === undefined}
                id={optionId}
                value={index}
              />
            </ChoiceOption>
          );
        })}
        {allowOther ? (
          <ChoiceOption id={`${id}-other`} label="Other">
            <RadioGroupItem
              aria-invalid={invalid && own === undefined}
              id={`${id}-other`}
              value={OTHER}
            />
          </ChoiceOption>
        ) : null}
      </RadioGroup>
      {own === undefined ? null : (
        <OtherText
          autoFocus={typed !== null}
          describedBy={describedBy}
          invalid={invalid}
          onChange={changeOwn}
          question={question}
          value={own}
        />
      )}
      {required || value === undefined ? null : (
        <div>
          <Button
            aria-label={`Clear answer to ${question}`}
            onClick={clear}
            size="sm"
            type="button"
            variant="ghost"
          >
            Clear answer
          </Button>
        </div>
      )}
    </>
  );
};
