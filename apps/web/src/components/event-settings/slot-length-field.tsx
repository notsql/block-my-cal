import { FieldError, FieldLegend, FieldSet } from "@bmc/ui/components/field";
import { ToggleGroup, ToggleGroupItem } from "@bmc/ui/components/toggle-group";
import { useState } from "react";

import { fieldMessages } from "@/components/form/field-messages";
import { useFieldContext } from "@/components/form/form-context";

import { SLOT_PRESETS } from "./event-form-options";
import { SlotMinutesInput } from "./slot-minutes-input";

const OTHER = "other";

export const SlotLengthField = () => {
  const field = useFieldContext<number>();
  const [picksOther, setPicksOther] = useState(false);
  // Discarding changes can bring back a length no preset covers, so the value counts too.
  const other = picksOther || !SLOT_PRESETS.includes(field.state.value);
  const messages = fieldMessages(field.state.meta.errors);
  const pressed = other ? OTHER : String(field.state.value);
  const handlePick = (values: unknown[]) => {
    const [picked] = values;

    if (picked === undefined) {
      return;
    }

    if (picked === OTHER) {
      setPicksOther(true);
      return;
    }

    setPicksOther(false);
    field.handleChange(Number(picked));
  };
  const handleMinutes = (minutes: number) => {
    // Typing a preset's length must not swap the box for that preset's button.
    setPicksOther(true);
    field.handleChange(minutes);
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
            className="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90 aria-pressed:hover:text-primary-foreground px-3.5 tabular-nums"
            key={minutes}
            value={String(minutes)}
          >
            {minutes} min
          </ToggleGroupItem>
        ))}
        <ToggleGroupItem
          className="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90 aria-pressed:hover:text-primary-foreground px-3.5"
          value={OTHER}
        >
          Other
        </ToggleGroupItem>
      </ToggleGroup>
      {other ? (
        <SlotMinutesInput
          minutes={field.state.value}
          onBlur={field.handleBlur}
          onChange={handleMinutes}
        />
      ) : null}
      <FieldError errors={messages} />
    </FieldSet>
  );
};
