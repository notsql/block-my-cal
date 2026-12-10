import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { Button } from "@bmc/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@bmc/ui/components/card";
import { FieldGroup } from "@bmc/ui/components/field";
import { useForm } from "@tanstack/react-form";
import { Link, useNavigate } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { useState } from "react";
import z from "zod";

import { authClient } from "@/lib/auth-client";
import { AuthMode } from "@/lib/auth-mode";

import { TextField } from "./text-field";

const MIN_PASSWORD = 8;
const UNREACHABLE =
  "We couldn't reach Block My Cal. Check your connection and try again.";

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
    switchPrompt: "New to Block My Cal?",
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

const selectSubmitting = (state: { isSubmitting: boolean }): boolean =>
  state.isSubmitting;

export const LoginPanel = ({ mode }: { mode: AuthMode }) => {
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const copy = COPY[mode];
  const isSignUp = mode === AuthMode.SignUp;

  const form = useForm({
    defaultValues: { name: "", email: "", password: "" },
    validators: { onSubmit: isSignUp ? signUpSchema : signInSchema },
    onSubmit: async ({ value }) => {
      setFormError(null);
      const callbacks = {
        onSuccess: () => {
          navigate({ to: "/events" });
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

      <CardContent className="px-6 sm:px-8">
        <form noValidate onSubmit={handleSubmit}>
          <FieldGroup className="gap-5">
            {isSignUp ? (
              <form.Field name="name">
                {(field) => (
                  <TextField
                    autoComplete="name"
                    errors={field.state.meta.errors}
                    label="Name"
                    name="name"
                    onBlur={field.handleBlur}
                    onValueChange={field.handleChange}
                    value={field.state.value}
                  />
                )}
              </form.Field>
            ) : null}
            <form.Field name="email">
              {(field) => (
                <TextField
                  autoComplete="email"
                  errors={field.state.meta.errors}
                  inputMode="email"
                  label="Email"
                  name="email"
                  onBlur={field.handleBlur}
                  onValueChange={field.handleChange}
                  type="email"
                  value={field.state.value}
                />
              )}
            </form.Field>
            <form.Field name="password">
              {(field) => (
                <TextField
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  errors={field.state.meta.errors}
                  label="Password"
                  name="password"
                  onBlur={field.handleBlur}
                  onValueChange={field.handleChange}
                  type="password"
                  value={field.state.value}
                />
              )}
            </form.Field>

            {formError === null ? null : (
              <Alert variant="destructive">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}

            <form.Subscribe selector={selectSubmitting}>
              {(isSubmitting) => (
                <Button className="h-10" disabled={isSubmitting} type="submit">
                  {isSubmitting ? copy.pending : copy.submit}
                </Button>
              )}
            </form.Subscribe>
          </FieldGroup>
        </form>
      </CardContent>

      <CardFooter className="text-muted-foreground px-6 text-sm sm:px-8">
        <p>
          {copy.switchPrompt}{" "}
          <Link
            className="text-foreground font-medium underline underline-offset-4 hover:decoration-2"
            search={{ mode: copy.switchTo }}
            to="/login"
          >
            {copy.switchLabel}
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
};
