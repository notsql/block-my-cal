import { withForm } from "@/components/form/use-app-form";

import { eventDefaults } from "./event-form-options";

export const MaxTeamsField = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <form.AppField name="maxTeams">
      {(field) => (
        <field.NumberField
          description="Leave empty to let guests pick any number."
          label="Teams a guest can pick"
          placeholder="No limit"
        />
      )}
    </form.AppField>
  ),
});
