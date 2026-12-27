import { FieldGroup } from "@bmc/ui/components/field";

import { AccessField } from "@/components/event-settings/access-field";
import { AllowChangesField } from "@/components/event-settings/allow-changes-field";
import { DraftingFields } from "@/components/event-settings/drafting-fields";
import { EmailRulesFields } from "@/components/event-settings/email-rules-fields";
import { eventDefaults } from "@/components/event-settings/event-form-options";
import { MaxTeamsField } from "@/components/event-settings/max-teams-field";
import { withForm } from "@/components/form/use-app-form";

export const BookingFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <FieldGroup className="gap-6">
      <AccessField form={form} />
      <EmailRulesFields form={form} />
      <AllowChangesField form={form} />
      <MaxTeamsField form={form} />
      <DraftingFields form={form} />
    </FieldGroup>
  ),
});
