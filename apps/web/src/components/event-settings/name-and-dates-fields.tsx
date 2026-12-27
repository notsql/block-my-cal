import { withForm } from "@/components/form/use-app-form";

import { EventDatesFields } from "./event-dates-fields";
import { eventDefaults } from "./event-form-options";

export const NameAndDatesFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <>
      <form.AppField name="name">
        {(field) => (
          <field.TextField
            description="Guests see this on the booking page."
            label="Event name"
          />
        )}
      </form.AppField>
      <EventDatesFields form={form} />
    </>
  ),
});
