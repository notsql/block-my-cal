import { formMessageSchema } from "@bmc/models/event";
import { revalidateLogic } from "@tanstack/react-form";
import { z } from "zod";

import { useAppForm } from "@/components/form/use-app-form";

import type { EventDetail } from "../../-components/event-detail";
import { EditorForm } from "./editor-form";
import { THANK_YOU_ID } from "./element-ids";
import type { Builder } from "./use-form-builder";
import { useSaveSettings } from "./use-save-settings";

const thankYouSchema = z.object({ thankYouMessage: formMessageSchema });

// Edits the message at the end in its place, leaving the event's settings as they are. Saving
// it empty removes it.
export const ThankYouForm = ({
  builder,
  event,
}: {
  builder: Builder;
  event: EventDetail;
}) => {
  const { editorProps, save, showProblem } = useSaveSettings({
    builder,
    event,
    openerId: THANK_YOU_ID,
  });

  const form = useAppForm({
    // An older server does not send a message.
    defaultValues: { thankYouMessage: event.thankYouMessage ?? "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: thankYouSchema },
    onSubmit: async ({ value }) => {
      await save(value);
    },
    onSubmitInvalid: showProblem,
  });

  return (
    <EditorForm {...editorProps} form={form}>
      <form.AppField name="thankYouMessage">
        {(field) => (
          <field.RichTextField
            autoFocus
            description="Guests see this once they have booked."
            inputClassName="border-input"
            label="Thank-you message"
            placeholder="Thank-you message"
          />
        )}
      </form.AppField>
    </EditorForm>
  );
};
