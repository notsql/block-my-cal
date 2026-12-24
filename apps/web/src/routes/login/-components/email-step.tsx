import { Button } from "@bmc/ui/components/button";
import { FieldGroup, FieldSeparator } from "@bmc/ui/components/field";
import type { FormEvent } from "react";
import { z } from "zod";

import { FormAlert } from "@/components/form/form-alert";
import { useAppForm } from "@/components/form/use-app-form";
import { MessageCard } from "@/components/message-card";
import { sendCode } from "@/lib/send-code";

import { LegalNote } from "./legal-note";
import type { LoginStepProps } from "./login-steps";
import { emailAddress, LoginStep, selectSubmitting } from "./login-steps";
import { SocialButtons } from "./social-buttons";

const emailSchema = z.object({ email: emailAddress });

export const EmailStep = ({
  email,
  formError,
  onError,
  onStep,
  redirect,
  takesFocus,
}: LoginStepProps) => {
  const form = useAppForm({
    defaultValues: { email },
    validators: { onSubmit: emailSchema },
    onSubmit: async ({ value }) => {
      onError(null);
      const failure = await sendCode(value.email, "sign-in");

      if (failure !== null) {
        onError(failure);
        return;
      }

      onStep(LoginStep.Code, value.email);
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };

  return (
    <MessageCard
      description="Free for organisers and hosts. Guests never need an account."
      title="Sign in or create an account"
    >
      <div className="flex flex-col gap-5">
        <form noValidate onSubmit={handleSubmit}>
          <FieldGroup className="gap-5">
            <form.AppField name="email">
              {(field) => (
                <field.TextField
                  autoComplete="email"
                  autoFocus={takesFocus}
                  inputMode="email"
                  label="Email"
                  type="email"
                />
              )}
            </form.AppField>
            <FormAlert message={formError} />
            <form.AppForm>
              <form.SubmitButton
                label="Email me a code"
                pendingLabel="Sending code…"
              />
            </form.AppForm>
          </FieldGroup>
        </form>
        <FieldSeparator>or</FieldSeparator>
        <div className="flex flex-col gap-3">
          <SocialButtons
            onError={onError}
            onStart={() => onError(null)}
            redirect={redirect}
          />
          <form.Subscribe selector={selectSubmitting}>
            {(isSubmitting) => (
              <Button
                disabled={isSubmitting}
                onClick={() =>
                  onStep(LoginStep.Password, form.state.values.email)
                }
                type="button"
                variant="ghost"
              >
                Use a password
              </Button>
            )}
          </form.Subscribe>
        </div>
        <LegalNote />
      </div>
    </MessageCard>
  );
};
