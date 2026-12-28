import { AccessField } from "@/components/event-settings/access-field";
import { AllowChangesField } from "@/components/event-settings/allow-changes-field";
import { DraftingFields } from "@/components/event-settings/drafting-fields";
import { EmailRulesFields } from "@/components/event-settings/email-rules-fields";
import { eventDefaults } from "@/components/event-settings/event-form-options";
import { MaxTeamsField } from "@/components/event-settings/max-teams-field";
import { withForm } from "@/components/form/use-app-form";

import { SettingsSection } from "@/components/settings-section";

export const BookingFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <>
      <SettingsSection title="Access">
        <AccessField form={form} />
        <EmailRulesFields form={form} />
      </SettingsSection>
      <SettingsSection title="Guest choices">
        <AllowChangesField form={form} />
        <MaxTeamsField form={form} />
      </SettingsSection>
      <SettingsSection title="Drafts and deadline">
        <DraftingFields form={form} />
      </SettingsSection>
    </>
  ),
});
