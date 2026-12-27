import { useStore } from "@tanstack/react-form";
import { useState } from "react";

import type { AuthFailure } from "@/lib/auth-answer";

import { codeErrorMessage, codeSchema, withoutSpaces } from "./email-code";
import { useAppForm } from "./use-app-form";

// Taking the code that was just emailed, and asking for another.
export const useCodeEntry = ({
  onResend,
  onSubmit,
}: {
  // Resolves with what to tell the person if no code could be sent.
  onResend: () => Promise<string | null>;
  onSubmit: (code: string) => Promise<AuthFailure | null>;
}) => {
  const [error, setError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  const form = useAppForm({
    defaultValues: { code: "" },
    validators: { onSubmit: codeSchema },
    onSubmit: async ({ value }) => {
      setError(null);
      setResent(false);
      const failure = await onSubmit(withoutSpaces(value.code));

      if (failure !== null) {
        setError(codeErrorMessage(failure));
      }
    },
  });
  const isSubmitting = useStore(form.store, (state) => state.isSubmitting);

  const resend = async () => {
    setError(null);
    setResent(false);
    setResending(true);

    const failure = await onResend();

    setResending(false);
    setResent(failure === null);
    setError(failure);
  };

  return { error, form, isSubmitting, resend, resending, resent };
};
