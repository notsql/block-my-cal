import type { EventSettings } from "@bmc/models/event";
import { ChangeScope } from "@bmc/models/event";

import { withForm } from "@/components/form/use-app-form";

import { provesGuests } from "./can-guests-change";
import { CHANGE_SCOPE_CHOICES, eventDefaults } from "./event-form-options";

const selectProvesGuests = (state: { values: EventSettings }): boolean =>
  provesGuests(state.values);

export const ChangeScopeField = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <form.Subscribe selector={selectProvesGuests}>
      {(isProven) => (
        <form.AppField name="changeScope">
          {(field) => (
            <field.ChoiceField
              choices={CHANGE_SCOPE_CHOICES}
              description={
                isProven
                  ? undefined
                  : "Turn on Verify emails first, so only the guest can change it."
              }
              label="What guests can change"
              lockedTo={isProven ? undefined : ChangeScope.Nothing}
            />
          )}
        </form.AppField>
      )}
    </form.Subscribe>
  ),
});
