import { eventSettingsSchema } from "@bmc/models/event";
import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { buttonVariants } from "@bmc/ui/components/button";
import { revalidateLogic } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { eventDefaults } from "@/components/event-settings/event-form-options";
import { ActionBar } from "@/components/form/action-bar";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { CreateEventFields } from "./create-event-fields";

const COULD_NOT_CREATE =
  "We couldn't create the event. Check your connection and try again.";

const browserTimeZone = (): string =>
  Intl.DateTimeFormat().resolvedOptions().timeZone;

export const CreateEventForm = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createEvent = useMutation(
    orpc.event.create.mutationOptions({
      onSuccess: async (created) => {
        await queryClient.invalidateQueries({
          queryKey: orpc.event.list.key(),
        });
        toast.success(`${created.name} is ready`);
        navigate({
          to: "/events/$eventId",
          params: { eventId: created.id },
        });
      },
    })
  );

  const form = useAppForm({
    defaultValues: eventDefaults(browserTimeZone()),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: eventSettingsSchema },
    onSubmit: async ({ value }) => {
      await createEvent.mutateAsync(value).catch(() => undefined);
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };

  return (
    <form className="flex flex-1 flex-col" noValidate onSubmit={handleSubmit}>
      <form.AppForm>
        <CreateEventFields form={form} />

        {createEvent.isError ? (
          <div className="px-5 pb-6 sm:px-8">
            <Alert variant="destructive">
              <AlertDescription>
                {errorMessage(createEvent.error, COULD_NOT_CREATE)}
              </AlertDescription>
            </Alert>
          </div>
        ) : null}

        {/* The foot of the sheet. On a phone it reaches into the page's bottom padding, to end
            flush with the screen. */}
        <ActionBar className="mx-0 max-md:-mb-10 sm:mx-0 md:mt-auto md:rounded-b-xl">
          <Link className={buttonVariants({ variant: "ghost" })} to="/events">
            Cancel
          </Link>
          <form.SubmitButton label="Create event" pendingLabel="Creating…" />
        </ActionBar>
      </form.AppForm>
    </form>
  );
};
