import { eventSettingsShape } from "@bmc/models/event";
import { revalidateLogic } from "@tanstack/react-form";
import { z } from "zod";

import { useAppForm } from "@/components/form/use-app-form";

import type { EventDetail } from "../../-components/event-detail";
import { EditorForm } from "./editor-form";
import { EVENT_NAME_ID } from "./element-ids";
import type { Builder } from "./use-form-builder";
import { useSaveSettings } from "./use-save-settings";

const nameSchema = z.object({ name: eventSettingsShape.name });

// Edits the event's name in its place, leaving its other settings as they are.
export const NameForm = ({
  builder,
  event,
}: {
  builder: Builder;
  event: EventDetail;
}) => {
  const { editorProps, save, showProblem } = useSaveSettings({
    builder,
    event,
    openerId: EVENT_NAME_ID,
  });

  const form = useAppForm({
    defaultValues: { name: event.name },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: nameSchema },
    onSubmit: async ({ value }) => {
      await save({ name: value.name });
    },
    onSubmitInvalid: showProblem,
  });

  return (
    <EditorForm {...editorProps} form={form}>
      <form.AppField name="name">
        {(field) => (
          <field.TextField
            autoFocus
            inputClassName="border-input text-2xl font-semibold tracking-tight md:text-2xl"
            isInline
            label="Event name"
            placeholder="Event name"
          />
        )}
      </form.AppField>
    </EditorForm>
  );
};
