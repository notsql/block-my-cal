import { FieldGroup } from "@bmc/ui/components/field";
import { useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { useState } from "react";
import { toast } from "sonner";

import { FormAlert } from "@/components/form/form-alert";
import { useAppForm } from "@/components/form/use-app-form";
import { authAnswer, authErrorMessage } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";
import { nameSchema } from "@/lib/name-schema";
import { recheckSession } from "@/lib/session";

export const NameForm = ({ name }: { name: string }) => {
  const queryClient = useQueryClient();
  // The prop only changes when the session is next checked.
  const [savedName, setSavedName] = useState(name);
  const [formError, setFormError] = useState<string | null>(null);

  const form = useAppForm({
    defaultValues: { name },
    validators: { onSubmit: nameSchema },
    onSubmit: async ({ value }) => {
      const newName = value.name.trim();
      setFormError(null);

      if (newName === savedName) {
        return;
      }

      const { error } = await authAnswer(
        authClient.updateUser({ name: newName })
      );

      if (error !== null) {
        setFormError(authErrorMessage(error));
        return;
      }

      recheckSession(queryClient);
      setSavedName(newName);
      toast.success("Name saved");
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };

  return (
    <form noValidate onSubmit={handleSubmit}>
      <FieldGroup className="gap-5">
        <form.AppField name="name">
          {(field) => <field.TextField autoComplete="name" label="Name" />}
        </form.AppField>
        <FormAlert message={formError} />
        <form.AppForm>
          <form.SubmitButton label="Save name" pendingLabel="Saving…" />
        </form.AppForm>
      </FieldGroup>
    </form>
  );
};
