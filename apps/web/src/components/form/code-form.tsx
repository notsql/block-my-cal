import { Button } from "@bmc/ui/components/button";
import { FieldGroup } from "@bmc/ui/components/field";
import type { FormEvent } from "react";

import type { AuthFailure } from "@/lib/auth-answer";

import { FormAlert } from "./form-alert";
import { useCodeEntry } from "./use-code-entry";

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
  const { error, form, isSubmitting, resend, resending, resent } = useCodeEntry(
    { onResend, onSubmit }
  );
  const busy = isSubmitting || resending;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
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
          <FormAlert message={error} />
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
