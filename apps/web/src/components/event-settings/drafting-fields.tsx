import type { EventSettings } from "@bmc/models/event";

import { withForm } from "@/components/form/use-app-form";

import { DeadlineField } from "./deadline-field";
import { eventDefaults, MODE_CHOICES } from "./event-form-options";

const selectHasDeadline = (state: { values: EventSettings }): boolean =>
  state.values.bulkDeadline !== null;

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
      <form.Subscribe selector={selectHasDeadline}>
        {(hasDeadline) =>
          hasDeadline ? (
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
