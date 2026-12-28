import type { EventSettings } from "@bmc/models/event";

import { withFieldGroup } from "@/components/form/use-app-form";

import { AllowedEmailsField } from "./allowed-emails-field";
import { hasAllowedList } from "./can-guests-change";

type EmailRules = Pick<EventSettings, "allowedEmails" | "verifyEmail">;

const NO_RULES: EmailRules = { allowedEmails: [], verifyEmail: false };

const selectHasList = (state: { values: EmailRules }): boolean =>
  hasAllowedList(state.values);

// Who can book through the open link, in any form that holds these two settings.
export const EmailRulesGroup = withFieldGroup({
  defaultValues: NO_RULES,
  render: ({ group }) => (
    <>
      <group.AppField name="allowedEmails">
        {() => <AllowedEmailsField />}
      </group.AppField>
      <group.Subscribe selector={selectHasList}>
        {(hasList) => (
          <group.AppField name="verifyEmail">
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
          </group.AppField>
        )}
      </group.Subscribe>
    </>
  ),
});

export const EMAIL_RULES_FIELDS = {
  allowedEmails: "allowedEmails",
  verifyEmail: "verifyEmail",
} as const;
