import type { EventSettings } from "@bmc/models/event";
import { EventMode } from "@bmc/models/event";

import { withForm } from "@/components/form/use-app-form";

import { DeadlineField } from "./deadline-field";
import { eventDefaults, MODE_CHOICES } from "./event-form-options";

const selectMode = (state: { values: EventSettings }): EventMode =>
  state.values.mode;

export const DraftingFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => {
    const clearDeadlineUnlessBulk = ({ value }: { value: EventMode }) => {
      form.setFieldValue("bulkDeadline", value === EventMode.Bulk ? "" : null);
    };

    return (
      <>
        <form.AppField
          listeners={{ onChange: clearDeadlineUnlessBulk }}
          name="mode"
        >
          {(field) => (
            <field.ChoiceField
              choices={MODE_CHOICES}
              label="When meetings are drafted"
            />
          )}
        </form.AppField>
        {/* Always registered, so its errors land even when bulk is picked late. */}
        <form.AppField name="bulkDeadline">
          {() => (
            <form.Subscribe selector={selectMode}>
              {(mode) => (mode === EventMode.Bulk ? <DeadlineField /> : null)}
            </form.Subscribe>
          )}
        </form.AppField>
      </>
    );
  },
});
