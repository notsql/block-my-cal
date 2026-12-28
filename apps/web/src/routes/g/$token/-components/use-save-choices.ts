import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { isRefusal } from "@/lib/is-refusal";
import { orpc } from "@/utils/orpc";

import { useRefreshBooking } from "./use-refresh-booking";

// Saves a guest's teams and times, with their first answers if they are giving any.
export const useSaveChoices = ({
  givesAnswers = false,
  onSaved,
}: {
  givesAnswers?: boolean;
  // Once the page has the booking as it now is.
  onSaved?: () => void;
} = {}) => {
  const refresh = useRefreshBooking();

  return useMutation(
    orpc.guestBooking.changeSlots.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(givesAnswers ? "Changes saved" : "Times saved");
        onSaved?.();
      },
      onError: async (error) => {
        toast.error(
          errorMessage(
            error,
            givesAnswers
              ? "We couldn't save your changes."
              : "We couldn't save your times."
          )
        );

        // The event may have changed since the page loaded, so it is fetched as it is now.
        if (isRefusal(error, "BAD_REQUEST")) {
          await refresh();
        }
      },
    })
  );
};
