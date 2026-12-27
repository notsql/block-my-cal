import { eventSettingsShape } from "@bmc/models/event";
import { revalidateLogic } from "@tanstack/react-form";
import { z } from "zod";

import { DeadlineField } from "@/components/event-settings/deadline-field";
import { useAppForm } from "@/components/form/use-app-form";

import type { EventDetail } from "../../-components/event-detail";
import { eventToSettings } from "../../settings/-components/event-to-settings";
import { EditorForm } from "./editor-form";
import { DEADLINE_ID, ITEM_FORM_ID } from "./element-ids";
import type { Builder } from "./use-form-builder";
import { useSaveSettings } from "./use-save-settings";

const deadlineSchema = z.object({
  bulkDeadline: eventSettingsShape.bulkDeadline,
});

// Edits when choices close in its place, leaving the event's other settings as they are.
export const DeadlineForm = ({
  builder,
  event,
}: {
  builder: Builder;
  event: EventDetail;
}) => {
  const { editorProps, save, showProblem } = useSaveSettings({
    builder,
    event,
    openerId: DEADLINE_ID,
    startsAt: `#${ITEM_FORM_ID} #bulkDeadline`,
  });

  const form = useAppForm({
    defaultValues: { bulkDeadline: eventToSettings(event).bulkDeadline },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: deadlineSchema },
    onSubmit: async ({ value }) => {
      await save(value);
    },
    onSubmitInvalid: showProblem,
  });

  return (
    <EditorForm {...editorProps} form={form}>
      <form.AppField name="bulkDeadline">
        {() => <DeadlineField />}
      </form.AppField>
    </EditorForm>
  );
};
