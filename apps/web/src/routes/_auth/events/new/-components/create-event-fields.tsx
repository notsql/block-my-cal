import { AccessField } from "@/components/event-settings/access-field";
import { DraftingFields } from "@/components/event-settings/drafting-fields";
import { EventDatesFields } from "@/components/event-settings/event-dates-fields";
import { eventDefaults } from "@/components/event-settings/event-form-options";
import { EventNameField } from "@/components/event-settings/event-name-field";
import { EventTimeZoneField } from "@/components/event-settings/event-time-zone-field";
import { LengthAndFormatFields } from "@/components/event-settings/length-and-format-fields";
import { MaxTeamsField } from "@/components/event-settings/max-teams-field";
import { PanelRulesFields } from "@/components/event-settings/panel-rules-fields";
import { PanelSizeFields } from "@/components/event-settings/panel-size-fields";
import { WorkingHoursFields } from "@/components/event-settings/working-hours-fields";
import { withForm } from "@/components/form/use-app-form";
import { SettingsSection } from "@/components/settings-section";

import { MoreSettings } from "./more-settings";

// Every setting on one page, grouped as in the event's own settings, with the rarer ones tucked away.
export const CreateEventFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <div className="divide-y border-t">
      <SettingsSection heading="h2" title="Details">
        <EventNameField form={form} />
      </SettingsSection>
      <SettingsSection heading="h2" title="Dates and times">
        <EventDatesFields form={form} />
        <WorkingHoursFields form={form} />
        <EventTimeZoneField form={form} />
      </SettingsSection>
      <SettingsSection heading="h2" title="Interviews">
        <LengthAndFormatFields form={form} />
      </SettingsSection>
      <SettingsSection heading="h2" title="Bookings">
        <AccessField form={form} />
        <DraftingFields form={form} />
      </SettingsSection>
      <MoreSettings>
        <PanelSizeFields form={form} />
        <MaxTeamsField form={form} />
        <PanelRulesFields form={form} />
      </MoreSettings>
    </div>
  ),
});
