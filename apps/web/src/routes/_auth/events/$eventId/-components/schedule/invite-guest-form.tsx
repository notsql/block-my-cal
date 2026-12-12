import { FieldError, FieldGroup } from "@bmc/ui/components/field";
import { useMutation } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { useRefreshGuests } from "./use-refresh-guests";

const COULD_NOT_INVITE = "We couldn't send the invite. Try again.";

const inviteSchema = z.object({
  name: z.string().trim().min(1, "Enter their name"),
  email: z.email("Enter an email address like name@example.com"),
});

export const InviteGuestForm = ({
  eventId,
  onSent,
}: {
  eventId: string;
  onSent: () => void;
}) => {
  const refresh = useRefreshGuests();
  const invite = useMutation(
    orpc.guest.invite.mutationOptions({ onSuccess: refresh })
  );

  const form = useAppForm({
    defaultValues: { name: "", email: "" },
    validators: { onSubmit: inviteSchema },
    onSubmit: async ({ value, formApi }) => {
      await invite
        .mutateAsync({
          eventId,
          name: value.name.trim(),
          email: value.email.trim(),
        })
        .then(() => {
          formApi.reset();
          toast.success(`Invite sent to ${value.email.trim()}`);
          onSent();
        })
        .catch(() => undefined);
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };

  return (
    <form className="flex flex-col gap-6" noValidate onSubmit={handleSubmit}>
      <form.AppForm>
        <FieldGroup className="gap-4">
          <form.AppField name="name">
            {(field) => <field.TextField autoComplete="off" label="Name" />}
          </form.AppField>
          <form.AppField name="email">
            {(field) => (
              <field.TextField
                autoComplete="off"
                inputMode="email"
                label="Email"
                type="email"
              />
            )}
          </form.AppField>
          {invite.isError ? (
            <FieldError>
              {errorMessage(invite.error, COULD_NOT_INVITE)}
            </FieldError>
          ) : null}
        </FieldGroup>
        <div className="flex justify-end">
          <form.SubmitButton label="Send invite" pendingLabel="Sending…" />
        </div>
      </form.AppForm>
    </form>
  );
};
