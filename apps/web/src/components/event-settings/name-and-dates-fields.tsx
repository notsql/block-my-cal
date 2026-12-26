import { withForm } from "@/components/form/use-app-form";

import { EventDatesField } from "./event-dates-field";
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
      <form.AppField name="startsOn">{() => <EventDatesField />}</form.AppField>
      {/* Registered so its errors reach the dates field above. */}
      <form.AppField name="endsOn">{() => null}</form.AppField>
    </>
  ),
});
