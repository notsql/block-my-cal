import {
  Field,
  FieldError,
  FieldLegend,
  FieldSet,
} from "@bmc/ui/components/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@bmc/ui/components/native-select";
import { ToggleGroup, ToggleGroupItem } from "@bmc/ui/components/toggle-group";
import type { ChangeEvent } from "react";
import { useState } from "react";

import { fieldMessages } from "@/components/form/field-messages";
import { useFieldContext } from "@/components/form/form-context";

import { SLOT_PRESETS } from "./event-form-options";

const OTHER = "other";
const STEP = 5;
const LONGEST = 480;
// 5, 10 … 480: every length the API accepts, so no wrong value can be picked.
const LENGTHS = Array.from(
  { length: LONGEST / STEP },
  (_, index) => (index + 1) * STEP
);

export const SlotLengthField = () => {
  const field = useFieldContext<number>();
  const [other, setOther] = useState(!SLOT_PRESETS.includes(field.state.value));
  const messages = fieldMessages(field.state.meta.errors);
  const pressed = other ? OTHER : String(field.state.value);
  const handlePick = (values: unknown[]) => {
    const [picked] = values;

    if (picked === undefined) {
      return;
    }

    if (picked === OTHER) {
      setOther(true);
      return;
    }

    setOther(false);
    field.handleChange(Number(picked));
  };
  const handleMinutes = (event: ChangeEvent<HTMLSelectElement>) => {
    field.handleChange(Number(event.target.value));
  };

  return (
    <FieldSet>
      <FieldLegend variant="label">Interview length</FieldLegend>
      <ToggleGroup
        className="flex-wrap"
        onValueChange={handlePick}
        spacing={2}
        value={[pressed]}
        variant="outline"
      >
        {SLOT_PRESETS.map((minutes) => (
          <ToggleGroupItem
            className="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90 aria-pressed:hover:text-primary-foreground h-10 px-3.5 tabular-nums"
            key={minutes}
            value={String(minutes)}
          >
            {minutes} min
          </ToggleGroupItem>
        ))}
        <ToggleGroupItem
          className="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90 aria-pressed:hover:text-primary-foreground h-10 px-3.5"
          value={OTHER}
        >
          Other
        </ToggleGroupItem>
      </ToggleGroup>
      {other ? (
        <Field className="w-40">
          <NativeSelect
            aria-label="Minutes per interview"
            className="h-10 w-full tabular-nums"
            onBlur={field.handleBlur}
            onChange={handleMinutes}
            value={String(field.state.value)}
          >
            {LENGTHS.map((minutes) => (
              <NativeSelectOption key={minutes} value={String(minutes)}>
                {minutes} min
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      ) : null}
      <FieldError errors={messages} />
    </FieldSet>
  );
};
