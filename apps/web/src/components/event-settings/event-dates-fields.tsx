import type { EventSettings } from "@bmc/models/event";
import { Checkbox } from "@bmc/ui/components/checkbox";
import { Field, FieldLabel } from "@bmc/ui/components/field";
import { useStore } from "@tanstack/react-form";
import { useState } from "react";

import { withForm } from "@/components/form/use-app-form";

import { DateAndTime } from "./date-and-time";
import { eventDefaults } from "./event-form-options";

const NO_END_ID = "endsOn-none";

const OpenCalendar = {
  Start: "start",
  End: "end",
  // Opened by picking a start.
  EndAfterStart: "end-after-start",
} as const;
type OpenCalendar = (typeof OpenCalendar)[keyof typeof OpenCalendar];

const selectStart = (state: { values: EventSettings }): string =>
  state.values.startsOn;
const selectEnd = (state: { values: EventSettings }): string | null =>
  state.values.endsOn;

// When the event starts and ends, where picking the start leads on to the end. The end can be
// left open for an ongoing event.
export const EventDatesFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => {
    const startsOn = useStore(form.store, selectStart);
    const endsOn = useStore(form.store, selectEnd);
    const [open, setOpen] = useState<OpenCalendar | null>(null);
    const isOngoing = endsOn === null;
    const isEndOpen =
      open === OpenCalendar.End || open === OpenCalendar.EndAfterStart;

    const pickStart = (day: string) => {
      form.setFieldValue("startsOn", day);

      if (endsOn === null) {
        return;
      }

      if (endsOn < day) {
        form.setFieldValue("endsOn", "");
      }

      setOpen(OpenCalendar.EndAfterStart);
    };
    const pickEnd = (day: string) => {
      form.setFieldValue("endsOn", day);
    };
    // The start also closes as the end opens in its place, which must stay open.
    const changeStartOpen = (next: boolean) => {
      setOpen((current) => {
        if (next) {
          return OpenCalendar.Start;
        }

        return current === OpenCalendar.Start ? null : current;
      });
    };
    const changeEndOpen = (next: boolean) => {
      setOpen(next ? OpenCalendar.End : null);
    };
    const changeOngoing = (checked: boolean) => {
      form.setFieldValue("endsOn", checked ? null : "");

      if (checked) {
        form.setFieldValue("endTime", null);
      }
    };

    return (
      // By the form's own width, as settings have a menu beside them.
      <div className="grid gap-6 @xl/field-group:grid-cols-2 @xl/field-group:gap-4">
        <form.AppField name="startsOn">
          {(date) => (
            <form.AppField name="startTime">
              {(time) => (
                <DateAndTime
                  date={date}
                  dateLabel="Start date"
                  onChange={pickStart}
                  onOpenChange={changeStartOpen}
                  open={open === OpenCalendar.Start}
                  returnsFocus={!isEndOpen}
                  time={time}
                  timeLabel="Start time"
                />
              )}
            </form.AppField>
          )}
        </form.AppField>
        <div className="flex min-w-0 flex-col gap-3">
          <form.AppField name="endsOn">
            {(date) => (
              <form.AppField name="endTime">
                {(time) => (
                  <DateAndTime
                    date={date}
                    dateLabel="End date"
                    disabled={isOngoing}
                    from={startsOn === "" ? undefined : startsOn}
                    onChange={pickEnd}
                    onOpenChange={changeEndOpen}
                    open={isEndOpen}
                    opensOn={
                      open === OpenCalendar.EndAfterStart ? startsOn : undefined
                    }
                    time={time}
                    timeLabel="End time"
                  />
                )}
              </form.AppField>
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
    );
  },
});
