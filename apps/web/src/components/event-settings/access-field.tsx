import { withForm } from "@/components/form/use-app-form";

import { ACCESS_CHOICES, eventDefaults } from "./event-form-options";

export const AccessField = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <form.AppField name="access">
      {(field) => (
        <field.ChoiceField choices={ACCESS_CHOICES} label="Who can book" />
      )}
    </form.AppField>
  ),
});
