import type { GuestDraft } from "@bmc/models/guest";
import { useEffect, useEffectEvent, useState } from "react";

import { client } from "@/utils/orpc";

// What an address is being verified for. Only one is asked about at a time.
export const CodePurpose = {
  Book: "book",
  ContinueDraft: "continue_draft",
  SaveDraft: "save_draft",
} as const;
export type CodePurpose = (typeof CodePurpose)[keyof typeof CodePurpose];

export interface CodeRequest {
  email: string;
  purpose: CodePurpose;
}

export interface VerifiedCode extends CodeRequest {
  // What was saved for the address, if anything.
  draft: GuestDraft | null;
}

export const isSameAddress = (one: string, other: string): boolean =>
  one.trim().toLowerCase() === other.trim().toLowerCase();

// Proving an address with an emailed code. The last one proven is kept with its proof.
export const useEmailCode = (
  slug: string,
  onVerified: (verified: VerifiedCode) => void
) => {
  // The code being asked for, once it has been sent.
  const [request, setRequest] = useState<CodeRequest | null>(null);
  const [proven, setProven] = useState<{ email: string; proof: string } | null>(
    null
  );
  const [arrived, setArrived] = useState<VerifiedCode | null>(null);
  const tell = useEffectEvent(onVerified);

  // Told a render later, so that it sees the proof and all that was typed during the check.
  useEffect(() => {
    if (arrived === null) {
      return;
    }

    setArrived(null);
    tell(arrived);
  }, [arrived]);

  const send = async ({ email, purpose }: CodeRequest): Promise<void> => {
    await client.guestBooking.sendCode({
      slug,
      email,
      ...(purpose === CodePurpose.Book ? {} : { forDraft: true }),
    });
    // A new code undoes the proof its address already had.
    setProven((current) =>
      current !== null && isSameAddress(current.email, email) ? null : current
    );
  };

  const verify = async (asked: CodeRequest, code: string): Promise<void> => {
    // An older server does not send the draft.
    const { draft = null, proof } = await client.guestBooking.verifyCode({
      slug,
      email: asked.email,
      code,
    });
    setProven({ email: asked.email, proof });
    setRequest(null);
    setArrived({ ...asked, draft });
  };

  return {
    close: () => setRequest(null),
    forgetProof: () => setProven(null),
    open: setRequest,
    proofFor: (email: string): string | undefined =>
      proven !== null && isSameAddress(proven.email, email)
        ? proven.proof
        : undefined,
    request,
    send,
    verify,
  };
};

export type EmailCode = ReturnType<typeof useEmailCode>;
