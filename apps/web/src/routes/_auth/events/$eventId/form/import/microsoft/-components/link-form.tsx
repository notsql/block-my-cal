import { buttonVariants } from "@bmc/ui/components/button";
import { FieldGroup } from "@bmc/ui/components/field";
import { Link } from "@tanstack/react-router";
import type { FormEvent } from "react";

import { FormAlert } from "@/components/form/form-alert";
import { useAppForm } from "@/components/form/use-app-form";

import { linkSchema } from "./link-schema";

export const LinkForm = ({
  error,
  eventId,
  onRead,
}: {
  error: string | null;
  eventId: string;
  // Settles once the form is read, or could not be.
  onRead: (url: string) => Promise<void>;
}) => {
  const form = useAppForm({
    defaultValues: { url: "" },
    validators: { onSubmit: linkSchema },
    onSubmit: async ({ value }) => {
      await onRead(value.url.trim());
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };

  return (
    <form noValidate onSubmit={handleSubmit}>
      <FieldGroup className="gap-5">
        <form.AppField name="url">
          {(field) => (
            <field.TextField
              autoComplete="off"
              description="Paste the link people use to fill in the form. The form must be open and let anyone respond."
              inputMode="url"
              label="Form link"
            />
          )}
        </form.AppField>
        <FormAlert message={error} />
        <div className="flex flex-wrap gap-2">
          <form.AppForm>
            <form.SubmitButton
              label="Read form"
              pendingLabel="Reading the form…"
            />
          </form.AppForm>
          <Link
            activeOptions={{ exact: true }}
            className={buttonVariants({ variant: "ghost" })}
            params={{ eventId }}
            to="/events/$eventId/form"
          >
            Cancel
          </Link>
        </div>
      </FieldGroup>
    </form>
  );
};
