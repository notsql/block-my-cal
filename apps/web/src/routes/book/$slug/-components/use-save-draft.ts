import type { GuestDraft } from "@bmc/models/guest";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { errorMessage } from "@/lib/error-message";
import { isRefusal } from "@/lib/is-refusal";
import { orpc } from "@/utils/orpc";

import { COULD_NOT_SAVE } from "./booking-copy";
import type { EmailCode } from "./use-email-code";
import { CodePurpose } from "./use-email-code";

// Saves what is filled in under an address, once it is proven.
export const useSaveDraft = ({
  draft,
  email,
  emailCode,
  explainUnsent,
  refetchEvent,
  refuseEmail,
  slug,
}: {
  draft: GuestDraft;
  email: string;
  emailCode: EmailCode;
  explainUnsent: (
    error: unknown,
    say: (message: string) => void
  ) => Promise<void>;
  refetchEvent: () => Promise<void>;
  refuseEmail: (message: string) => void;
  slug: string;
}) => {
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const mutation = useMutation(orpc.guestBooking.saveDraft.mutationOptions());
  // Whatever is changed after saving is not saved, so "Saved" goes with the first edit.
  const contents = JSON.stringify({ ...draft, email });

  const askForCode = async () => {
    const request = { email, purpose: CodePurpose.SaveDraft };
    setSending(true);

    try {
      await emailCode.send(request);
      emailCode.open(request);
    } catch (failure) {
      await explainUnsent(failure, setError);
    } finally {
      setSending(false);
    }
  };

  const save = async () => {
    const proof = emailCode.proofFor(email);
    setError(null);

    if (proof === undefined) {
      await askForCode();
      return;
    }

    try {
      await mutation.mutateAsync({ ...draft, email, proof, slug });
      setSaved(contents);
    } catch (failure) {
      const message = errorMessage(failure, COULD_NOT_SAVE);

      if (isRefusal(failure, "CONFLICT")) {
        refuseEmail(message);
        return;
      }

      // The proof has run out. An address no longer allowed is refused its code too.
      if (isRefusal(failure, "FORBIDDEN")) {
        emailCode.forgetProof();
        await askForCode();
        return;
      }

      setError(message);

      if (isRefusal(failure, "BAD_REQUEST")) {
        await refetchEvent();
      }
    }
  };

  return {
    clearError: () => setError(null),
    error,
    isSaved: saved === contents,
    isSaving: sending || mutation.isPending,
    save,
  };
};
