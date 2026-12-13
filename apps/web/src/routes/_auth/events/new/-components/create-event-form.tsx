import { eventSettingsSchema } from "@bmc/models/event";
import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { buttonVariants } from "@bmc/ui/components/button";
import { revalidateLogic } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { eventDefaults } from "@/components/event-settings/event-form-options";
import { EventSettingsFields } from "@/components/event-settings/event-settings-fields";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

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
    <form className="flex flex-col gap-8" noValidate onSubmit={handleSubmit}>
      <form.AppForm>
        <EventSettingsFields form={form} panelsEnd={null} showAll={false} />

        {createEvent.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {errorMessage(createEvent.error, COULD_NOT_CREATE)}
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="bg-background/95 sticky bottom-0 -mx-5 flex items-center justify-end gap-3 border-t px-5 py-4 backdrop-blur sm:-mx-8 sm:px-8">
          <Link className={buttonVariants({ variant: "ghost" })} to="/events">
            Cancel
          </Link>
          <form.SubmitButton label="Create event" pendingLabel="Creating…" />
        </div>
      </form.AppForm>
    </form>
  );
};
