import { FieldGroup } from "@bmc/ui/components/field";

import { eventDefaults } from "@/components/event-settings/event-form-options";
import { LengthAndFormatFields } from "@/components/event-settings/length-and-format-fields";
import { PanelRulesFields } from "@/components/event-settings/panel-rules-fields";
import { PanelSizeFields } from "@/components/event-settings/panel-size-fields";
import { withForm } from "@/components/form/use-app-form";

export const InterviewsFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <FieldGroup className="gap-6">
      <LengthAndFormatFields form={form} />
      <PanelSizeFields form={form} />
      <PanelRulesFields form={form} />
    </FieldGroup>
  ),
});
