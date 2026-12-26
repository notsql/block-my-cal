import { FieldGroup } from "@bmc/ui/components/field";

import { eventDefaults } from "@/components/event-settings/event-form-options";
import { EventTimeZoneField } from "@/components/event-settings/event-time-zone-field";
import { NameAndDatesFields } from "@/components/event-settings/name-and-dates-fields";
import { withForm } from "@/components/form/use-app-form";

export const GeneralFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <FieldGroup className="gap-6">
      <NameAndDatesFields form={form} />
      <EventTimeZoneField form={form} />
    </FieldGroup>
  ),
});
