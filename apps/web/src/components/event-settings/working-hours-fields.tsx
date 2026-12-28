import {
  FieldDescription,
  FieldLegend,
  FieldSet,
} from "@bmc/ui/components/field";

import { withForm } from "@/components/form/use-app-form";

import { eventDefaults } from "./event-form-options";

const HELP_ID = "working-hours-help";

// The hours guests can book within, the same on every day of the event.
export const WorkingHoursFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <FieldSet aria-describedby={HELP_ID} className="gap-3">
      <FieldLegend variant="label">Working hours</FieldLegend>
      {/* The same columns as the dates above. */}
      <div className="grid grid-cols-2 gap-4">
        <form.AppField name="startTime">
          {(field) => <field.TimeField label="Start time" />}
        </form.AppField>
        <form.AppField name="endTime">
          {(field) => <field.TimeField label="End time" />}
        </form.AppField>
      </div>
      <FieldDescription id={HELP_ID}>
        Guests are only offered times within these hours each day. Leave blank
        for no limit.
      </FieldDescription>
    </FieldSet>
  ),
});
