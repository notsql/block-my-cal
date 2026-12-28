import { eventDefaults } from "@/components/event-settings/event-form-options";
import { LengthAndFormatFields } from "@/components/event-settings/length-and-format-fields";
import { PanelRulesFields } from "@/components/event-settings/panel-rules-fields";
import { PanelSizeFields } from "@/components/event-settings/panel-size-fields";
import { withForm } from "@/components/form/use-app-form";

import { SettingsSection } from "@/components/settings-section";

export const InterviewsFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <>
      <SettingsSection title="Meetings">
        <LengthAndFormatFields form={form} />
      </SettingsSection>
      <SettingsSection title="Panels">
        <PanelSizeFields form={form} />
      </SettingsSection>
      <SettingsSection title="Scheduling">
        <PanelRulesFields form={form} />
      </SettingsSection>
    </>
  ),
});
