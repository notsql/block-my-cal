import type { EventSettings } from "@bmc/models/event";

import { withForm } from "@/components/form/use-app-form";

import { canGuestsChange } from "./can-guests-change";
import { DeadlineField } from "./deadline-field";
import { eventDefaults, MODE_CHOICES } from "./event-form-options";

// Late changes mean nothing without a deadline, or where guests cannot change a booking at all.
const selectOffersLate = (state: { values: EventSettings }): boolean =>
  state.values.bulkDeadline !== null && canGuestsChange(state.values);

export const DraftingFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <>
      <form.AppField name="mode">
        {(field) => (
          <field.ChoiceField
            choices={MODE_CHOICES}
            label="When meetings are drafted"
          />
        )}
      </form.AppField>
      <form.AppField name="bulkDeadline">
        {() => <DeadlineField />}
      </form.AppField>
      <form.Subscribe selector={selectOffersLate}>
        {(offersLate) =>
          offersLate ? (
            <form.AppField name="allowLateChanges">
              {(field) => (
                <field.SwitchField
                  description="Only guests who have already booked. Nobody new can sign up."
                  label="Let guests change their times after bookings close"
                />
              )}
            </form.AppField>
          ) : null
        }
      </form.Subscribe>
    </>
  ),
});
