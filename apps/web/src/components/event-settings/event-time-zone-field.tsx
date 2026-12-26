import { withForm } from "@/components/form/use-app-form";

import { eventDefaults } from "./event-form-options";

export const EventTimeZoneField = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <form.AppField name="timeZone">
      {(field) => (
        <field.TimeZoneField
          description="Every date and time in this event uses it."
          label="Time zone"
        />
      )}
    </form.AppField>
  ),
});
