import { Button } from "@bmc/ui/components/button";
import { FieldGroup } from "@bmc/ui/components/field";
import type { FormEvent } from "react";
import { z } from "zod";

import { FormAlert } from "@/components/form/form-alert";
import { useAppForm } from "@/components/form/use-app-form";
import { MessageCard } from "@/components/message-card";
import { authAnswer, authErrorMessage } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";

import type { LoginStepProps } from "./login-steps";
import { emailAddress, LoginStep, selectSubmitting } from "./login-steps";
import { useEnterApp } from "./use-enter-app";

const passwordSchema = z.object({
  email: emailAddress,
  password: z.string().min(1, "Enter your password"),
});

export const PasswordStep = ({
  email,
  formError,
  onError,
  onStep,
  redirect,
  takesFocus,
}: LoginStepProps) => {
  const enterApp = useEnterApp(redirect);

  const form = useAppForm({
    defaultValues: { email, password: "" },
    validators: { onSubmit: passwordSchema },
    onSubmit: async ({ value }) => {
      onError(null);
      const { data, error } = await authAnswer(authClient.signIn.email(value));

      if (error !== null) {
        onError(authErrorMessage(error));
        return;
      }

      enterApp(data.user);
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };

  return (
    <MessageCard
      description="Pick up your events where you left them."
      title="Sign in with a password"
    >
      <form noValidate onSubmit={handleSubmit}>
        <FieldGroup className="gap-5">
          <form.AppField name="email">
            {(field) => (
              <field.TextField
                autoComplete="email"
                autoFocus={takesFocus && email === ""}
                inputMode="email"
                label="Email"
                type="email"
              />
            )}
          </form.AppField>
          <form.AppField name="password">
            {(field) => (
              <field.TextField
                autoComplete="current-password"
                autoFocus={takesFocus && email !== ""}
                label="Password"
                type="password"
              />
            )}
          </form.AppField>
          <FormAlert message={formError} />
          <form.AppForm>
            <form.SubmitButton label="Sign in" pendingLabel="Signing in…" />
          </form.AppForm>
        </FieldGroup>
      </form>
      <form.Subscribe selector={selectSubmitting}>
        {(isSubmitting) => (
          <Button
            disabled={isSubmitting}
            onClick={() => onStep(LoginStep.Email, form.state.values.email)}
            type="button"
            variant="ghost"
          >
            Email me a code instead
          </Button>
        )}
      </form.Subscribe>
    </MessageCard>
  );
};
