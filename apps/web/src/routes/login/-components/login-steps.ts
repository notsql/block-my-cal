import { z } from "zod";

export const LoginStep = {
  Email: "email",
  Code: "code",
  Password: "password",
} as const;
export type LoginStep = (typeof LoginStep)[keyof typeof LoginStep];

// What every step is given: the address so far, and the one alert they share.
export interface LoginStepProps {
  email: string;
  formError: string | null;
  onError: (message: string | null) => void;
  onStep: (step: LoginStep, email: string) => void;
  redirect?: string;
  // False when the visitor has only just arrived, so the page leaves the keyboard alone.
  takesFocus: boolean;
}

export const emailAddress = z.email(
  "Enter an email address like name@example.com"
);

export const selectSubmitting = (state: { isSubmitting: boolean }): boolean =>
  state.isSubmitting;
