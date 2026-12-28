import type { EventSettings } from "@bmc/models/event";
import { EventAccess } from "@bmc/models/event";

import { withForm } from "@/components/form/use-app-form";

import { EMAIL_RULES_FIELDS, EmailRulesGroup } from "./email-rules-group";
import { eventDefaults } from "./event-form-options";

const selectAccess = (state: { values: EventSettings }): EventAccess =>
  state.values.access;

// Only for events open to anyone.
export const EmailRulesFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <form.Subscribe selector={selectAccess}>
      {(access) =>
        access === EventAccess.Open ? (
          <EmailRulesGroup fields={EMAIL_RULES_FIELDS} form={form} />
        ) : null
      }
    </form.Subscribe>
  ),
});
