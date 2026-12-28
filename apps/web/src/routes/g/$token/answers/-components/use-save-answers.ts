import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { isRefusal } from "@/lib/is-refusal";
import { orpc } from "@/utils/orpc";

import { useRefreshBooking } from "../../-components/use-refresh-booking";

const COULD_NOT_SAVE = "We couldn't save your answers. Try again.";

// `onSaved` runs once the page has the answers as they now are.
export const useSaveAnswers = (onSaved: () => void) => {
  const refresh = useRefreshBooking();

  return useMutation(
    orpc.guestBooking.changeAnswers.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success("Answers saved");
        onSaved();
      },
      onError: async (error) => {
        // An older server does not have the procedure, and its own words for that help nobody.
        toast.error(
          isRefusal(error, "NOT_FOUND")
            ? COULD_NOT_SAVE
            : errorMessage(error, COULD_NOT_SAVE)
        );

        // The form may have changed since the page loaded, so its new questions are fetched.
        if (isRefusal(error, "BAD_REQUEST")) {
          await refresh();
        }
      },
    })
  );
};
