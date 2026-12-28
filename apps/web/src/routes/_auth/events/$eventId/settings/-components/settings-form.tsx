import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { Button } from "@bmc/ui/components/button";
import { revalidateLogic, useStore } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { toast } from "sonner";

import {
  settingsFormSchema,
  settingsToSave,
} from "@/components/event-settings/email-rules";
import { ActionBar } from "@/components/form/action-bar";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../-components/event-detail";
import { UnsavedChangesDialog } from "../../-components/unsaved-changes-dialog";
import { BookingFields } from "./booking-fields";
import { DeleteEvent } from "./delete-event";
import { eventToSettings } from "./event-to-settings";
import { GeneralFields } from "./general-fields";
import { InterviewsFields } from "./interviews-fields";
import type { SettingsFormPage } from "./settings-form-pages";

// The blocker's handlers only exist while a navigation is held.
const doNothing = () => undefined;

const COULD_NOT_SAVE =
  "We couldn't save your changes. Check your connection and try again.";

// One page's fields, but the form holds and saves every setting.
export const SettingsForm = ({
  event,
  page,
}: {
  event: EventDetail;
  page: SettingsFormPage;
}) => {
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
    validators: { onDynamic: settingsFormSchema },
    onSubmit: async ({ value, formApi }) => {
      const settings = settingsToSave(value);

      await updateEvent
        .mutateAsync({ eventId: event.id, ...settings })
        .then(() => {
          // The saved values become the new baseline, so nothing reads as unsaved.
          formApi.reset(settings);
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
    <form className="flex flex-1 flex-col" noValidate onSubmit={handleSubmit}>
      <form.AppForm>
        <div className="divide-y border-t">
          {page === "general" ? (
            <>
              <GeneralFields form={form} />
              <DeleteEvent event={event} />
            </>
          ) : null}
          {page === "interviews" ? <InterviewsFields form={form} /> : null}
          {page === "booking" ? <BookingFields form={form} /> : null}
        </div>

        {updateEvent.isError ? (
          <div className="px-5 pb-6 sm:px-8">
            <Alert variant="destructive">
              <AlertDescription>
                {errorMessage(updateEvent.error, COULD_NOT_SAVE)}
              </AlertDescription>
            </Alert>
          </div>
        ) : null}

        {/* The foot of the card. On a phone it reaches into the page's bottom padding, to end
            flush with the screen. */}
        <ActionBar className="mx-0 max-md:-mb-10 sm:mx-0 md:mt-auto md:rounded-br-xl">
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
        </ActionBar>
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
