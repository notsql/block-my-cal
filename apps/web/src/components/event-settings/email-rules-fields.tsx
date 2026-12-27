import type { EventSettings } from "@bmc/models/event";
import { EventAccess } from "@bmc/models/event";

import { withForm } from "@/components/form/use-app-form";

import { AllowedEmailsField } from "./allowed-emails-field";
import { hasAllowedList } from "./can-guests-change";
import { eventDefaults } from "./event-form-options";

const selectAccess = (state: { values: EventSettings }): EventAccess =>
  state.values.access;
const selectHasList = (state: { values: EventSettings }): boolean =>
  hasAllowedList(state.values);

// Who can book through the open link, so only for events open to anyone.
export const EmailRulesFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <form.Subscribe selector={selectAccess}>
      {(access) =>
        access === EventAccess.Open ? (
          <>
            <form.AppField name="allowedEmails">
              {() => <AllowedEmailsField />}
            </form.AppField>
            <form.Subscribe selector={selectHasList}>
              {(hasList) => (
                <form.AppField name="verifyEmail">
                  {(field) => (
                    <field.SwitchField
                      description={
                        hasList
                          ? "Always on when you limit who can book."
                          : "Guests enter a code we email them before they book."
                      }
                      label="Verify emails"
                      lockedTo={hasList ? true : undefined}
                    />
                  )}
                </form.AppField>
              )}
            </form.Subscribe>
          </>
        ) : null
      }
    </form.Subscribe>
  ),
});
