import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { useRefreshBooking } from "./use-refresh-booking";

export const AcceptMeetingButton = ({ token }: { token: string }) => {
  const refresh = useRefreshBooking();
  const accept = useMutation(
    orpc.guestBooking.accept.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success("Meeting accepted");
      },
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't accept the meeting."));
      },
    })
  );
  const confirm = () => {
    accept.mutate({ token });
  };

  return (
    <Button disabled={accept.isPending} onClick={confirm}>
      {accept.isPending ? <Spinner /> : null}
      Accept meeting
    </Button>
  );
};
