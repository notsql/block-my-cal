import { withForm } from "@/components/form/use-app-form";

import { eventDefaults } from "./event-form-options";

export const PanelSizeFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <>
      <form.AppField name="hostsPerTeam">
        {(field) => (
          <field.NumberField
            description="How many of each chosen team's hosts sit on a panel."
            label="Hosts per team"
          />
        )}
      </form.AppField>
      <form.AppField name="groupCap">
        {(field) => (
          <field.NumberField
            description="More than one makes a group interview."
            label="Guests per meeting"
          />
        )}
      </form.AppField>
    </>
  ),
});
