import type { EventSettings } from "@bmc/models/event";
import { EventFormat } from "@bmc/models/event";

import { withForm } from "@/components/form/use-app-form";

import { eventDefaults } from "./event-form-options";

const selectFormat = (state: { values: EventSettings }): EventFormat =>
  state.values.format;

export const PanelRulesFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => (
    <>
      <form.Subscribe selector={selectFormat}>
        {(format) => (
          <form.AppField name="requireRoom">
            {(field) => (
              <field.SwitchField
                description={
                  format === EventFormat.Online
                    ? "Online events don't use rooms."
                    : "Slots with no free room are not offered."
                }
                label="Every meeting needs a room"
                lockedTo={format === EventFormat.Online ? false : undefined}
              />
            )}
          </form.AppField>
        )}
      </form.Subscribe>
      <form.AppField name="autoReassign">
        {(field) => (
          <field.SwitchField
            description="When a host drops out, find a new host or time on its own. When off, the meeting is flagged for you."
            label="Fix meetings automatically"
          />
        )}
      </form.AppField>
    </>
  ),
});
