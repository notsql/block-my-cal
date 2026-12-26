import { EventFormat } from "@bmc/models/event";

import { withForm } from "@/components/form/use-app-form";

import { eventDefaults, FORMAT_CHOICES } from "./event-form-options";
import { SlotLengthField } from "./slot-length-field";

export const LengthAndFormatFields = withForm({
  defaultValues: eventDefaults(""),
  render: ({ form }) => {
    const dropRoomWhenOnline = ({ value }: { value: EventFormat }) => {
      if (value === EventFormat.Online) {
        form.setFieldValue("requireRoom", false);
      }
    };

    return (
      <>
        <form.AppField name="slotMinutes">
          {() => <SlotLengthField />}
        </form.AppField>
        <form.AppField
          listeners={{ onChange: dropRoomWhenOnline }}
          name="format"
        >
          {(field) => (
            <field.ChoiceField
              choices={FORMAT_CHOICES}
              columns={3}
              label="Format"
            />
          )}
        </form.AppField>
      </>
    );
  },
});
