import { EventFact } from "@/components/booking/event-fact";
import { DeadlineField } from "@/components/event-settings/deadline-field";
import { EventDatesField } from "@/components/event-settings/event-dates-field";
import {
  eventDefaults,
  FORMAT_CHOICES,
} from "@/components/event-settings/event-form-options";
import { SlotLengthField } from "@/components/event-settings/slot-length-field";
import { withForm } from "@/components/form/use-app-form";

import type { FactValues } from "./fact-values";

const defaultValues: FactValues = eventDefaults("");

// The settings screen's own field for one fact.
export const FactFields = withForm({
  defaultValues,
  props: { fact: EventFact.Dates as EventFact },
  render: ({ fact, form }) => {
    switch (fact) {
      case EventFact.Dates:
        return (
          <>
            <form.AppField name="startsOn">
              {() => <EventDatesField />}
            </form.AppField>
            {/* Registered so its errors reach the dates field above. */}
            <form.AppField name="endsOn">{() => null}</form.AppField>
          </>
        );
      case EventFact.Length:
        return (
          <form.AppField name="slotMinutes">
            {() => <SlotLengthField />}
          </form.AppField>
        );
      case EventFact.Format:
        return (
          <form.AppField name="format">
            {(field) => (
              <field.ChoiceField
                choices={FORMAT_CHOICES}
                columns={3}
                label="Format"
              />
            )}
          </form.AppField>
        );
      case EventFact.TimeZone:
        return (
          <form.AppField name="timeZone">
            {(field) => (
              <field.TimeZoneField
                description="Every date and time in this event uses it."
                label="Time zone"
              />
            )}
          </form.AppField>
        );
      default:
        return (
          <form.AppField name="bulkDeadline">
            {() => <DeadlineField />}
          </form.AppField>
        );
    }
  },
});
