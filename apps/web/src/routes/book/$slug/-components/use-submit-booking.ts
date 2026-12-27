import type { FormAnswer } from "@bmc/models/form-item";
import type { SubmittedBooking } from "@bmc/models/guest";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { isRefusal } from "@/lib/is-refusal";
import { orpc } from "@/utils/orpc";

import { COULD_NOT_BOOK } from "./booking-copy";

interface BookingRequest {
  answers: FormAnswer[];
  email: string;
  name: string;
  proof: string | undefined;
  slotStarts: Date[];
  slug: string;
  teamIds: string[];
}

export const useSubmitBooking = ({
  onUnproven,
  refetchEvent,
  refuseEmail,
}: {
  // The address must be verified, again or for the first time.
  onUnproven: () => void;
  refetchEvent: () => Promise<void>;
  refuseEmail: (message: string) => void;
}) => {
  const [error, setError] = useState<string | null>(null);
  // What was booked, when there is no page of the guest's own to go to.
  const [booked, setBooked] = useState<BookingRequest | null>(null);
  const navigate = useNavigate();
  const submit = useMutation(orpc.guestBooking.submit.mutationOptions());

  const book = async (request: BookingRequest) => {
    setError(null);

    try {
      // An older API does not send the token.
      const { token }: Partial<SubmittedBooking> =
        await submit.mutateAsync(request);

      if (token === undefined) {
        setBooked(request);
        return;
      }

      toast.success("Booked. We've emailed you a link to this page.");
      await navigate({ to: "/g/$token", params: { token }, replace: true });
    } catch (failure) {
      const message = errorMessage(failure, COULD_NOT_BOOK);

      if (isRefusal(failure, "CONFLICT")) {
        refuseEmail(message);
        return;
      }

      if (isRefusal(failure, "FORBIDDEN")) {
        onUnproven();
        refuseEmail(message);
        // The event may only now ask for a verified address.
        await refetchEvent();
        return;
      }

      setError(message);

      if (isRefusal(failure, "BAD_REQUEST")) {
        await refetchEvent();
      }
    }
  };

  return { book, booked, clearError: () => setError(null), error };
};
