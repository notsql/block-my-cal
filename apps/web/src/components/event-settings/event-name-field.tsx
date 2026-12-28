import { withForm } from "@/components/form/use-app-form";

import { eventDefaults } from "./event-form-options";

export const EventNameField = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <form.AppField name="name">
      {(field) => (
        <field.TextField
          description="Guests see this on the booking page."
          label="Event name"
        />
      )}
    </form.AppField>
  ),
});
