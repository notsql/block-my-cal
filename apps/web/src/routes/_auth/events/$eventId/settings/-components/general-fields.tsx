import { DeadlineField } from "@/components/event-settings/deadline-field";
import { EventDatesFields } from "@/components/event-settings/event-dates-fields";
import { eventDefaults } from "@/components/event-settings/event-form-options";
import { EventNameField } from "@/components/event-settings/event-name-field";
import { EventTimeZoneField } from "@/components/event-settings/event-time-zone-field";
import { WorkingHoursFields } from "@/components/event-settings/working-hours-fields";
import { withForm } from "@/components/form/use-app-form";

import { SettingsSection } from "@/components/settings-section";

export const GeneralFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <>
      <SettingsSection title="Details">
        <EventNameField form={form} />
      </SettingsSection>
      <SettingsSection title="Dates and times">
        <EventDatesFields form={form} />
        <WorkingHoursFields form={form} />
        <EventTimeZoneField form={form} />
      </SettingsSection>
      <SettingsSection title="Bookings">
        <form.AppField name="bulkDeadline">
          {() => <DeadlineField />}
        </form.AppField>
      </SettingsSection>
    </>
  ),
});
