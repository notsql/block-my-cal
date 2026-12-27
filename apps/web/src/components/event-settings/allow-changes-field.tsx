import type { EventSettings } from "@bmc/models/event";

import { withForm } from "@/components/form/use-app-form";

import { provesGuests } from "./can-guests-change";
import { eventDefaults } from "./event-form-options";

const selectProvesGuests = (state: { values: EventSettings }): boolean =>
  provesGuests(state.values);

export const AllowChangesField = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <form.Subscribe selector={selectProvesGuests}>
      {(isProven) => (
        <form.AppField name="allowChanges">
          {(field) => (
            <field.SwitchField
              description={
                isProven
                  ? undefined
                  : "Turn on Verify emails first, so only the guest can change it."
              }
              label="Let guests change their booking"
              lockedTo={isProven ? undefined : false}
            />
          )}
        </form.AppField>
      )}
    </form.Subscribe>
  ),
});
