import {
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@bmc/ui/components/field";

import { AccessField } from "@/components/event-settings/access-field";
import { DraftingFields } from "@/components/event-settings/drafting-fields";
import { eventDefaults } from "@/components/event-settings/event-form-options";
import { EventTimeZoneField } from "@/components/event-settings/event-time-zone-field";
import { LengthAndFormatFields } from "@/components/event-settings/length-and-format-fields";
import { MaxTeamsField } from "@/components/event-settings/max-teams-field";
import { NameAndDatesFields } from "@/components/event-settings/name-and-dates-fields";
import { PanelRulesFields } from "@/components/event-settings/panel-rules-fields";
import { PanelSizeFields } from "@/components/event-settings/panel-size-fields";
import { withForm } from "@/components/form/use-app-form";

import { MoreSettings } from "./more-settings";

// Every setting on one page, with the rarer ones tucked away.
export const CreateEventFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <>
      <FieldSet>
        <FieldLegend className="text-lg font-semibold">Event</FieldLegend>
        <FieldGroup className="gap-6">
          <NameAndDatesFields form={form} />
        </FieldGroup>
      </FieldSet>

      <FieldSeparator className="-mx-5 sm:-mx-8 md:mx-0" />

      <FieldSet>
        <FieldLegend className="text-lg font-semibold">Interviews</FieldLegend>
        <FieldGroup className="gap-6">
          <LengthAndFormatFields form={form} />
        </FieldGroup>
      </FieldSet>

      <FieldSeparator className="-mx-5 sm:-mx-8 md:mx-0" />

      <FieldSet>
        <FieldLegend className="text-lg font-semibold">Booking</FieldLegend>
        <FieldGroup className="gap-6">
          <AccessField form={form} />
          <DraftingFields form={form} />
          <EventTimeZoneField form={form} />
        </FieldGroup>
      </FieldSet>

      <MoreSettings>
        <PanelSizeFields form={form} />
        <MaxTeamsField form={form} />
        <PanelRulesFields form={form} />
      </MoreSettings>
    </>
  ),
});
