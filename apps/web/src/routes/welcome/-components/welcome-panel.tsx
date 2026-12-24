import { FieldGroup } from "@bmc/ui/components/field";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { useState } from "react";

import { FormAlert } from "@/components/form/form-alert";
import { useAppForm } from "@/components/form/use-app-form";
import { MessageCard } from "@/components/message-card";
import { authAnswer, authErrorMessage } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";
import { nameSchema } from "@/lib/name-schema";
import { nextPage } from "@/lib/next-page";
import { forgetAccount } from "@/lib/session";

export const WelcomePanel = ({ redirect }: { redirect?: string }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);

  const form = useAppForm({
    defaultValues: { name: "" },
    validators: { onSubmit: nameSchema },
    onSubmit: async ({ value }) => {
      setFormError(null);
      const { error } = await authAnswer(
        authClient.updateUser({ name: value.name.trim() })
      );

      if (error !== null) {
        setFormError(authErrorMessage(error));
        return;
      }

      forgetAccount(queryClient);
      navigate(nextPage(redirect));
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };

  return (
    <MessageCard
      description="Organisers and guests see it on events and invitations."
      title="What's your name?"
    >
      <form noValidate onSubmit={handleSubmit}>
        <FieldGroup className="gap-5">
          <form.AppField name="name">
            {(field) => <field.TextField autoComplete="name" label="Name" />}
          </form.AppField>
          <FormAlert message={formError} />
          <form.AppForm>
            <form.SubmitButton label="Continue" pendingLabel="Saving…" />
          </form.AppForm>
        </FieldGroup>
      </form>
    </MessageCard>
  );
};
