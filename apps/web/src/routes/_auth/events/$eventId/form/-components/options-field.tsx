import { Button } from "@bmc/ui/components/button";
import { FieldError, FieldLegend, FieldSet } from "@bmc/ui/components/field";
import { CircleIcon, PlusIcon, SquareIcon } from "lucide-react";
import { useId } from "react";

import { useFocusRequest } from "@/components/booking/use-focus-request";
import { fieldMessages } from "@/components/form/field-messages";
import { useFieldContext } from "@/components/form/form-context";

import { OptionInput } from "./option-input";

export const OptionsField = ({
  isSingleChoice,
}: {
  isSingleChoice: boolean;
}) => {
  const field = useFieldContext<string[]>();
  const id = useId();
  const requestFocus = useFocusRequest();
  const options = field.state.value;
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;
  const errorId = `${id}-error`;
  const inputId = (index: number): string => `${id}-${index}`;

  const change = (index: number, option: string) => {
    field.handleChange(options.with(index, option));
  };
  const addAt = (index: number) => {
    field.handleChange(options.toSpliced(index, 0, ""));
    requestFocus(`#${inputId(index)}`);
  };
  // The button goes with its option, so focus moves to the one that takes its place.
  const remove = (index: number) => {
    field.handleChange(options.toSpliced(index, 1));
    requestFocus(`#${inputId(Math.min(index, options.length - 2))}`);
  };
  const addLast = () => {
    addAt(options.length);
  };

  return (
    <FieldSet className="gap-2">
      <FieldLegend className="sr-only">Options</FieldLegend>
      {options.map((option, index) => {
        const number = index + 1;

        return (
          <OptionInput
            describedBy={invalid ? errorId : undefined}
            id={inputId(index)}
            invalid={invalid}
            key={number}
            marker={isSingleChoice ? CircleIcon : SquareIcon}
            number={number}
            onAddBelow={() => addAt(number)}
            onChange={(next) => change(index, next)}
            onRemove={options.length > 1 ? () => remove(index) : undefined}
            value={option}
          />
        );
      })}
      <FieldError errors={messages} id={errorId} />
      {/* Its icon sits under the markers, and its words under the options. */}
      <Button
        className="text-muted-foreground -ml-2.5 gap-3 self-start"
        onClick={addLast}
        type="button"
        variant="ghost"
      >
        <PlusIcon aria-hidden="true" />
        Add option
      </Button>
    </FieldSet>
  );
};
