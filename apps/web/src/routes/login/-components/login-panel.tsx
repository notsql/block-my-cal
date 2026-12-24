import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@bmc/ui/components/card";
import { FieldGroup, FieldSeparator } from "@bmc/ui/components/field";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { useState } from "react";
import { z } from "zod";

import { useAppForm } from "@/components/form/use-app-form";
import { authClient } from "@/lib/auth-client";
import { AuthMode } from "@/lib/auth-mode";
import { forgetAccount } from "@/lib/session";

import { arrivalMessage, UNREACHABLE } from "./sign-in-errors";
import { SocialButtons } from "./social-buttons";

const MIN_PASSWORD = 8;

const signInSchema = z.object({
  name: z.string(),
  email: z.email("Enter an email address like name@example.com"),
  password: z.string().min(1, "Enter your password"),
});

const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name"),
  email: z.email("Enter an email address like name@example.com"),
  password: z
    .string()
    .min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters`),
});

const COPY = {
  [AuthMode.SignIn]: {
    title: "Sign in",
    lede: "Pick up your events where you left them.",
    submit: "Sign in",
    pending: "Signing in…",
    switchPrompt: "New to notcal?",
    switchLabel: "Create an account",
    switchTo: AuthMode.SignUp,
  },
  [AuthMode.SignUp]: {
    title: "Create your account",
    lede: "Free for organisers and hosts. Guests never need one.",
    submit: "Create account",
    pending: "Creating account…",
    switchPrompt: "Already have an account?",
    switchLabel: "Sign in instead",
    switchTo: AuthMode.SignIn,
  },
} as const;

const legalLink =
  "text-foreground underline underline-offset-4 hover:decoration-2";

export const LoginPanel = ({
  mode,
  redirect,
  error,
}: {
  mode: AuthMode;
  redirect?: string;
  error?: string;
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(
    error === undefined ? null : arrivalMessage(error)
  );
  const copy = COPY[mode];
  const isSignUp = mode === AuthMode.SignUp;

  const form = useAppForm({
    defaultValues: { name: "", email: "", password: "" },
    validators: { onSubmit: isSignUp ? signUpSchema : signInSchema },
    onSubmit: async ({ value }) => {
      setFormError(null);
      const callbacks = {
        onSuccess: () => {
          forgetAccount(queryClient);

          if (redirect === undefined) {
            navigate({ to: "/events" });
            return;
          }

          navigate({ href: redirect });
        },
        onError: (context: {
          error: { message?: string; statusText: string };
        }) => {
          setFormError(context.error.message || UNREACHABLE);
        },
      };

      if (isSignUp) {
        await authClient.signUp.email(value, callbacks);
        return;
      }

      await authClient.signIn.email(
        { email: value.email, password: value.password },
        callbacks
      );
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };

  return (
    <Card className="w-full max-w-sm gap-6 py-8">
      <CardHeader className="gap-2 px-6 sm:px-8">
        <CardTitle>
          <h1 className="text-2xl font-semibold tracking-tight">
            {copy.title}
          </h1>
        </CardTitle>
        <CardDescription className="text-sm">{copy.lede}</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-5 px-6 sm:px-8">
        <form noValidate onSubmit={handleSubmit}>
          <FieldGroup className="gap-5">
            {isSignUp ? (
              <form.AppField name="name">
                {(field) => (
                  <field.TextField autoComplete="name" label="Name" />
                )}
              </form.AppField>
            ) : null}
            <form.AppField name="email">
              {(field) => (
                <field.TextField
                  autoComplete="email"
                  inputMode="email"
                  label="Email"
                  type="email"
                />
              )}
            </form.AppField>
            <form.AppField name="password">
              {(field) => (
                <field.TextField
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  label="Password"
                  type="password"
                />
              )}
            </form.AppField>

            {formError === null ? null : (
              <Alert variant="destructive">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <form.AppForm>
              <form.SubmitButton
                label={copy.submit}
                pendingLabel={copy.pending}
              />
            </form.AppForm>
          </FieldGroup>
        </form>
        <FieldSeparator>or</FieldSeparator>
        <SocialButtons
          mode={mode}
          onError={setFormError}
          onStart={() => setFormError(null)}
          redirect={redirect}
        />
        {isSignUp ? (
          <p className="text-muted-foreground text-sm text-pretty">
            By creating an account you agree to the{" "}
            <Link className={legalLink} to="/terms">
              Terms of service
            </Link>{" "}
            and{" "}
            <Link className={legalLink} to="/privacy">
              Privacy policy
            </Link>
            .
          </p>
        ) : null}
      </CardContent>

      <CardFooter className="text-muted-foreground px-6 text-sm sm:px-8">
        <p>
          {copy.switchPrompt}{" "}
          <Link
            className="text-foreground font-medium underline underline-offset-4 hover:decoration-2"
            search={{ mode: copy.switchTo, redirect }}
            to="/login"
          >
            {copy.switchLabel}
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
};
