import type { FormAnswer } from "@bmc/models/form-item";
import type { TimeRange } from "@bmc/models/time-range";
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
  slug: string;
  teamIds: string[];
  times: TimeRange[];
}

export const useSubmitBooking = ({
  onUnproven,
  refetchEvent,
  refuseEmail,
}: {
  // The address must be verified, again or for the first time.
  onUnproven: (email: string) => void;
  refetchEvent: () => Promise<void>;
  refuseEmail: (message: string) => void;
}) => {
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const submit = useMutation(orpc.guestBooking.submit.mutationOptions());

  // Says whether it was booked.
  const book = async (request: BookingRequest): Promise<boolean> => {
    setError(null);

    try {
      const { token } = await submit.mutateAsync(request);

      toast.success("Booked. We've emailed you a link to this page.");
      await navigate({ to: "/g/$token", params: { token }, replace: true });

      return true;
    } catch (failure) {
      const message = errorMessage(failure, COULD_NOT_BOOK);

      if (isRefusal(failure, "CONFLICT")) {
        refuseEmail(message);
        return false;
      }

      if (isRefusal(failure, "FORBIDDEN")) {
        onUnproven(request.email);
        refuseEmail(message);
        // The event may only now ask for a verified address.
        await refetchEvent();
        return false;
      }

      setError(message);

      if (isRefusal(failure, "BAD_REQUEST")) {
        await refetchEvent();
      }

      return false;
    }
  };

  return { book, clearError: () => setError(null), error };
};
