import type { AnswerValue } from "@bmc/models/form-item";
import { Button } from "@bmc/ui/components/button";
import { RadioGroup, RadioGroupItem } from "@bmc/ui/components/radio-group";
import { useRef } from "react";

import { ChoiceOption } from "./choice-option";

export const OneChoice = ({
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

  // The button goes once there is nothing to clear, so focus moves to the choices.
  const clear = () => {
    onChange(undefined);
    group.current?.querySelector<HTMLElement>("[role=radio]")?.focus();
  };

  return (
    <>
      <RadioGroup
        aria-describedby={describedBy}
        aria-invalid={invalid}
        aria-labelledby={labelId}
        className="text-foreground gap-2"
        onValueChange={onChange}
        ref={group}
        required={required}
        // Null, not undefined, so that it stays controlled while unanswered.
        value={value ?? null}
      >
        {choices.map((choice, index) => {
          const optionId = `${id}-${index}`;

          return (
            <ChoiceOption id={optionId} key={choice.label} label={choice.label}>
              <RadioGroupItem
                aria-invalid={invalid}
                id={optionId}
                value={choice.value}
              />
            </ChoiceOption>
          );
        })}
      </RadioGroup>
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
