import { eventSettingsShape } from "@bmc/models/event";
import { revalidateLogic, useStore } from "@tanstack/react-form";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { DeadlineField } from "@/components/event-settings/deadline-field";
import { FormAlert } from "@/components/form/form-alert";
import { useAppForm } from "@/components/form/use-app-form";

import { eventToSettings } from "../settings/-components/event-to-settings";
import type { EventDetail } from "./event-detail";
import { failureMessage } from "./save-failure";
import { changedSettings, useUpdateSettings } from "./use-update-settings";

const deadlineSchema = z.object({
  bulkDeadline: eventSettingsShape.bulkDeadline,
});

const doNothing = () => undefined;

// When bookings close, saved by itself.
export const ShareDeadline = ({ event }: { event: EventDetail }) => {
  const update = useUpdateSettings(event);

  const form = useAppForm({
    defaultValues: { bulkDeadline: eventToSettings(event).bulkDeadline },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: deadlineSchema },
    onSubmit: async ({ formApi, value }) => {
      await update
        .mutateAsync(changedSettings(event, value))
        .then(() => {
          // The saved date becomes the new baseline, so nothing reads as unsaved.
          formApi.reset(value);
          toast.success("Changes saved");
        })
        // The alert shows any error.
        .catch(doNothing);
    },
  });
  const hasChanges = useStore(form.store, (state) => !state.isDefaultValue);

  const handleSubmit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    form.handleSubmit();
  };

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={handleSubmit}>
      <form.AppForm>
        <form.AppField name="bulkDeadline">
          {() => <DeadlineField />}
        </form.AppField>
        <FormAlert message={failureMessage(update.error)} />
        {hasChanges ? (
          <div className="flex justify-end">
            <form.SubmitButton label="Save" pendingLabel="Saving…" />
          </div>
        ) : null}
      </form.AppForm>
    </form>
  );
};
