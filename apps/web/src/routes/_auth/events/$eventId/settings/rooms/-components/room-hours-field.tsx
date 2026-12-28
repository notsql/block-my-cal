import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@bmc/ui/components/field";
import { RadioGroup, RadioGroupItem } from "@bmc/ui/components/radio-group";
import { useId } from "react";

import { fieldMessages } from "@/components/form/field-messages";
import { useFieldContext } from "@/components/form/form-context";
import { useFormat } from "@/components/use-format";
import { isLocalTimeZone } from "@/lib/is-local-time-zone";

import { ClockTimeField } from "./clock-time-field";
import { RoomDaysField } from "./room-days-field";
import type { RoomHours } from "./room-hours";
import { eventWeekdays, HoursChoice } from "./room-hours";
import type { RoomEvent } from "./room-types";

const CHOICES = [
  { label: "Same hours each day", value: HoursChoice.Daily },
  { label: "Set later", value: HoursChoice.Later },
];

// When the new room can hold meetings: the same hours on the chosen weekdays, or nothing yet.
export const RoomHoursField = ({ event }: { event: RoomEvent }) => {
  const field = useFieldContext<RoomHours>();
  const id = useId();
  const titleId = `${id}-title`;
  const { weekStartsOn } = useFormat();
  const hours = field.state.value;

  const change = (changed: Partial<RoomHours>) => {
    field.handleChange({ ...hours, ...changed });
  };
  const changeChoice = (value: unknown) => {
    const picked = CHOICES.find((choice) => choice.value === value);

    if (picked === undefined) {
      return;
    }

    change({ choice: picked.value });
  };
  const changeFrom = (from: number) => {
    change({ from });
  };
  const changeTo = (to: number) => {
    change({ to });
  };
  const changeWeekdays = (weekdays: number[]) => {
    change({ weekdays });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <FieldTitle id={titleId}>Availability</FieldTitle>
        <RadioGroup
          aria-labelledby={titleId}
          className="gap-2 sm:grid-cols-2"
          onValueChange={changeChoice}
          value={hours.choice}
        >
          {CHOICES.map(({ label, value }) => (
            <FieldLabel htmlFor={`${id}-${value}`} key={value}>
              <Field orientation="horizontal">
                <RadioGroupItem id={`${id}-${value}`} value={value} />
                <FieldTitle>{label}</FieldTitle>
              </Field>
            </FieldLabel>
          ))}
        </RadioGroup>
      </div>
      {hours.choice === HoursChoice.Later ? (
        <FieldDescription>
          A room with no time marked is never booked.
        </FieldDescription>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <ClockTimeField
              label="From"
              onChange={changeFrom}
              value={hours.from}
            />
            <ClockTimeField label="To" onChange={changeTo} value={hours.to} />
          </div>
          <RoomDaysField
            onChange={changeWeekdays}
            options={eventWeekdays(event, weekStartsOn)}
            value={hours.weekdays}
          />
          <FieldDescription>
            {isLocalTimeZone(event.timeZone)
              ? null
              : `Times are in ${event.timeZone}. `}
            You can fine-tune them later.
          </FieldDescription>
        </>
      )}
      <FieldError errors={fieldMessages(field.state.meta.errors)} />
    </div>
  );
};
