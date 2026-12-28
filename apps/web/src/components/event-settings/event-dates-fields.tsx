import type { EventSettings } from "@bmc/models/event";
import { Checkbox } from "@bmc/ui/components/checkbox";
import { Field, FieldLabel } from "@bmc/ui/components/field";
import { Popover, PopoverContent } from "@bmc/ui/components/popover";
import { useStore } from "@tanstack/react-form";
import type { ComponentProps } from "react";
import { useState } from "react";

import { PickerCalendar } from "@/components/form/picker-calendar";
import { withForm } from "@/components/form/use-app-form";

import { eventDefaults } from "./event-form-options";

const START = "startsOn";
const END = "endsOn";
const NO_END_ID = "endsOn-none";

const selectStart = (state: { values: EventSettings }): string =>
  state.values.startsOn;
const selectEnd = (state: { values: EventSettings }): string | null =>
  state.values.endsOn;

// When the event starts and ends, behind one calendar. Opened from the start, it picks the start
// and then the end; from the end, only the end, once there is a start. The end can be left open
// for an ongoing event.
export const EventDatesFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => {
    const startsOn = useStore(form.store, selectStart);
    const endsOn = useStore(form.store, selectEnd);
    const [open, setOpen] = useState(false);
    // Kept once closed, for focus to return to its button.
    const [openedFrom, setOpenedFrom] = useState(START);
    const [isPickingEnd, setIsPickingEnd] = useState(false);
    const end = endsOn ?? "";
    const isOngoing = endsOn === null;

    // Also called while open, when the other date's button is pressed.
    const changeOpen: ComponentProps<typeof Popover>["onOpenChange"] = (
      next,
      { trigger }
    ) => {
      setOpen(next);

      if (!next) {
        return;
      }

      const pressed = trigger?.id === END ? END : START;

      setOpenedFrom(pressed);
      setIsPickingEnd(pressed === END && startsOn !== "");
    };
    const pickStart = (day: string) => {
      form.setFieldValue(START, day);

      if (isOngoing) {
        setOpen(false);
        return;
      }

      if (end < day) {
        form.setFieldValue(END, "");
      }

      setIsPickingEnd(true);
    };
    const pickEnd = (day: string) => {
      form.setFieldValue(END, day);
      setOpen(false);
    };
    const changeOngoing = (checked: boolean) => {
      form.setFieldValue(END, checked ? null : "");
    };

    return (
      <Popover onOpenChange={changeOpen} open={open} triggerId={openedFrom}>
        {/* Always side by side, as the calendar runs across both. */}
        <div className="grid grid-cols-2 gap-4">
          <form.AppField name={START}>
            {(field) => <field.DateField label="Start date" />}
          </form.AppField>
          <div className="flex min-w-0 flex-col gap-3">
            <form.AppField name={END}>
              {(field) => (
                <field.DateField disabled={isOngoing} label="End date" />
              )}
            </form.AppField>
            <Field orientation="horizontal">
              <Checkbox
                checked={isOngoing}
                id={NO_END_ID}
                onCheckedChange={changeOngoing}
              />
              <FieldLabel className="font-normal" htmlFor={NO_END_ID}>
                No end date
              </FieldLabel>
            </Field>
          </div>
        </div>
        <PopoverContent
          align={openedFrom === END ? "end" : "start"}
          className="w-field-pair p-0"
        >
          <PickerCalendar
            from={isPickingEnd ? startsOn : undefined}
            // Anew for the other date, to open on its month.
            key={openedFrom}
            onPick={isPickingEnd ? pickEnd : pickStart}
            span={{ from: startsOn, to: end }}
            twoMonths
            value={isPickingEnd && end !== "" ? end : startsOn}
          />
        </PopoverContent>
      </Popover>
    );
  },
});
