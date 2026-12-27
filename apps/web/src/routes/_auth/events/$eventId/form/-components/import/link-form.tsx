import { Button, buttonVariants } from "@bmc/ui/components/button";
import {
  FieldDescription,
  FieldGroup,
  FieldSeparator,
} from "@bmc/ui/components/field";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { useId } from "react";

import { FormAlert } from "@/components/form/form-alert";
import { useAppForm } from "@/components/form/use-app-form";

import { ImportSource } from "./import-source";
import { linkSchema } from "./link-schema";

export const LinkForm = ({
  error,
  eventId,
  onCancel,
  onRead,
}: {
  error: string | null;
  eventId: string;
  onCancel: () => void;
  // Settles once the form is read, or could not be.
  onRead: (url: string) => Promise<void>;
}) => {
  const driveHelpId = useId();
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
              description="Paste the link people use to fill in the form, from Google Forms or Microsoft Forms. The form must be open and let anyone respond."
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
          <Button onClick={onCancel} type="button" variant="ghost">
            Cancel
          </Button>
        </div>
        <FieldSeparator className="*:data-[slot=field-separator-content]:bg-popover">
          or
        </FieldSeparator>
        <div className="flex flex-col gap-2">
          <Link
            aria-describedby={driveHelpId}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary dark:border-primary/40 dark:bg-primary/10 dark:hover:bg-primary/15"
            )}
            params={{ eventId }}
            replace
            resetScroll={false}
            search={{ import: ImportSource.Google }}
            to="/events/$eventId/form"
          >
            {/* On white, as the logo is too dark for dark mode. */}
            <img
              alt=""
              className="size-5 rounded-sm bg-white p-0.5"
              height={20}
              src="/connectors/google-forms.svg"
              width={20}
            />
            Choose from Google Drive
          </Link>
          <FieldDescription id={driveHelpId}>
            This also works for your closed or private Google Forms.
          </FieldDescription>
        </div>
      </FieldGroup>
    </form>
  );
};
