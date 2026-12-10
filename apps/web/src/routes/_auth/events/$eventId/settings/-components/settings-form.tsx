import { eventSettingsSchema } from "@bmc/models/event";
import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { revalidateLogic } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { EventSettingsFields } from "@/components/event-settings/event-settings-fields";
import { useAppForm } from "@/components/form/use-app-form";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../-components/event-detail";
import { eventToSettings } from "./event-to-settings";

const COULD_NOT_SAVE =
  "We couldn't save your changes. Check your connection and try again.";

export const SettingsForm = ({ event }: { event: EventDetail }) => {
  const queryClient = useQueryClient();
  const updateEvent = useMutation(
    orpc.event.update.mutationOptions({
      onSuccess: async () => {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: orpc.event.get.key() }),
          queryClient.invalidateQueries({ queryKey: orpc.event.list.key() }),
        ]);
        toast.success("Changes saved");
      },
    })
  );

  const form = useAppForm({
    defaultValues: eventToSettings(event),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: eventSettingsSchema },
    onSubmit: async ({ value }) => {
      await updateEvent
        .mutateAsync({ eventId: event.id, ...value })
        .catch(() => undefined);
    },
  });

  const handleSubmit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    form.handleSubmit();
  };

  return (
    <form className="flex flex-col gap-8" noValidate onSubmit={handleSubmit}>
      <form.AppForm>
        <EventSettingsFields form={form} />

        {updateEvent.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {updateEvent.error.message || COULD_NOT_SAVE}
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="bg-background/95 sticky bottom-0 -mx-5 flex items-center justify-end gap-3 border-t px-5 py-4 backdrop-blur sm:-mx-8 sm:px-8">
          <form.SubmitButton label="Save changes" pendingLabel="Saving…" />
        </div>
      </form.AppForm>
    </form>
  );
};
