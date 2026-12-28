import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@bmc/ui/components/field";
import { RadioGroup, RadioGroupItem } from "@bmc/ui/components/radio-group";
import { cn } from "@bmc/ui/lib/utils";
import { useId } from "react";

import { fieldMessages } from "./field-messages";
import { useFieldContext } from "./form-context";

export interface Choice<Value extends string> {
  description?: string;
  disabled?: boolean;
  label: string;
  value: Value;
}

interface ChoiceFieldProps<Value extends string> {
  choices: Choice<Value>[];
  // Short choices sit side by side; described ones stack.
  columns?: 1 | 3;
  description?: string;
  label: string;
  // Shown this way and out of reach, while the value keeps what was last chosen.
  lockedTo?: Value;
}

export const ChoiceField = <Value extends string>({
  choices,
  columns = 1,
  description,
  label,
  lockedTo,
}: ChoiceFieldProps<Value>) => {
  const field = useFieldContext<Value>();
  // Its own, so two forms on show at once never share one.
  const groupId = useId();
  const isLocked = lockedTo !== undefined;
  const messages = fieldMessages(field.state.meta.errors);
  const handleChange = (value: unknown) => {
    const picked = choices.find((choice) => choice.value === value);

    if (picked !== undefined) {
      field.handleChange(picked.value);
    }
  };

  return (
    <FieldSet>
      <FieldLegend variant="label">{label}</FieldLegend>
      {description === undefined ? null : (
        <FieldDescription>{description}</FieldDescription>
      )}
      <RadioGroup
        className={cn("gap-2", columns === 3 && "sm:grid-cols-3")}
        name={field.name}
        onValueChange={handleChange}
        value={lockedTo ?? field.state.value}
      >
        {choices.map((choice) => {
          const id = `${groupId}-${choice.value}`;
          const isDisabled = isLocked || choice.disabled;

          return (
            <FieldLabel htmlFor={id} key={choice.value}>
              <Field data-disabled={isDisabled} orientation="horizontal">
                <RadioGroupItem
                  disabled={isDisabled}
                  id={id}
                  value={choice.value}
                />
                <FieldContent>
                  <FieldTitle>{choice.label}</FieldTitle>
                  {choice.description === undefined ? null : (
                    <FieldDescription>{choice.description}</FieldDescription>
                  )}
                </FieldContent>
              </Field>
            </FieldLabel>
          );
        })}
      </RadioGroup>
      <FieldError errors={messages} />
    </FieldSet>
  );
};
