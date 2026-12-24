import { Button } from "@bmc/ui/components/button";
import { FieldGroup } from "@bmc/ui/components/field";
import { useStore } from "@tanstack/react-form";
import type { FormEvent } from "react";
import { useState } from "react";

import type { AuthFailure } from "@/lib/auth-answer";

import { codeErrorMessage, codeSchema, withoutSpaces } from "./email-code";
import { FormAlert } from "./form-alert";
import { useAppForm } from "./use-app-form";

interface CodeFormProps {
  label: string;
  onChangeEmail?: () => void;
  // Resolves with what to tell the person if no code could be sent.
  onResend: () => Promise<string | null>;
  onSubmit: (code: string) => Promise<AuthFailure | null>;
  pendingLabel: string;
}

// Asks for the code that was just emailed, so it takes the keyboard as it appears.
export const CodeForm = ({
  label,
  onChangeEmail,
  onResend,
  onSubmit,
  pendingLabel,
}: CodeFormProps) => {
  const [formError, setFormError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  const form = useAppForm({
    defaultValues: { code: "" },
    validators: { onSubmit: codeSchema },
    onSubmit: async ({ value }) => {
      setFormError(null);
      setResent(false);
      const failure = await onSubmit(withoutSpaces(value.code));

      if (failure !== null) {
        setFormError(codeErrorMessage(failure));
      }
    },
  });
  const isSubmitting = useStore(form.store, (state) => state.isSubmitting);
  const busy = isSubmitting || resending;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };

  const resend = async () => {
    setFormError(null);
    setResent(false);
    setResending(true);

    const failure = await onResend();

    setResending(false);
    setResent(failure === null);
    setFormError(failure);
  };

  return (
    <div className="flex flex-col gap-3">
      <form noValidate onSubmit={handleSubmit}>
        <FieldGroup className="gap-5">
          <form.AppField name="code">
            {(field) => (
              <field.TextField
                autoComplete="one-time-code"
                autoFocus
                inputMode="numeric"
                label="Code"
              />
            )}
          </form.AppField>
          <FormAlert message={formError} />
          <form.AppForm>
            <form.SubmitButton
              disabled={resending}
              label={label}
              pendingLabel={pendingLabel}
            />
          </form.AppForm>
        </FieldGroup>
      </form>
      <Button disabled={busy} onClick={resend} type="button" variant="outline">
        Send a new code
      </Button>
      {onChangeEmail === undefined ? null : (
        <Button
          disabled={busy}
          onClick={onChangeEmail}
          type="button"
          variant="ghost"
        >
          Use a different email
        </Button>
      )}
      {/* Always on the page, so screen readers announce the text when it arrives. */}
      <p className="text-muted-foreground text-center text-sm" role="status">
        {resent ? "We sent a new code." : null}
      </p>
    </div>
  );
};
