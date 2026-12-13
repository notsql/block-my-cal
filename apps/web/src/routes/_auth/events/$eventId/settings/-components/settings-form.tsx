import { eventSettingsSchema } from "@bmc/models/event";
import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { Button } from "@bmc/ui/components/button";
import { revalidateLogic, useStore } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { EventSettingsFields } from "@/components/event-settings/event-settings-fields";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../-components/event-detail";
import { UnsavedChangesDialog } from "../../-components/unsaved-changes-dialog";
import { DeleteEvent } from "./delete-event";
import { eventToSettings } from "./event-to-settings";

// The blocker's handlers only exist while a navigation is held.
const doNothing = () => undefined;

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
    onSubmit: async ({ value, formApi }) => {
      await updateEvent
        .mutateAsync({ eventId: event.id, ...value })
        .then(() => {
          // The saved values become the new baseline, so nothing reads as unsaved.
          formApi.reset(value);
        })
        .catch(() => undefined);
    },
  });
  const hasChanges = useStore(form.store, (state) => !state.isDefaultValue);
  const blocker = useBlocker({
    shouldBlockFn: () => !form.state.isDefaultValue,
    enableBeforeUnload: hasChanges,
    withResolver: true,
  });
  const discard = () => {
    form.reset();
  };

  const handleSubmit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    form.handleSubmit();
  };

  return (
    <form className="flex flex-col gap-8" noValidate onSubmit={handleSubmit}>
      <form.AppForm>
        <EventSettingsFields
          form={form}
          panelsEnd={<DeleteEvent event={event} />}
          showAll
        />

        {updateEvent.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {errorMessage(updateEvent.error, COULD_NOT_SAVE)}
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="bg-background/95 sticky bottom-0 -mx-5 flex items-center justify-end gap-3 border-t px-5 py-4 backdrop-blur sm:-mx-8 sm:px-8">
          <Button
            disabled={!hasChanges}
            onClick={discard}
            type="button"
            variant="ghost"
          >
            Discard changes
          </Button>
          <form.SubmitButton
            disabled={!hasChanges}
            label="Save changes"
            pendingLabel="Saving…"
          />
        </div>
      </form.AppForm>
      <UnsavedChangesDialog
        description="Your changes to this event's settings will be lost."
        onLeave={blocker.proceed ?? doNothing}
        onStay={blocker.reset ?? doNothing}
        open={blocker.status === "blocked"}
      />
    </form>
  );
};
