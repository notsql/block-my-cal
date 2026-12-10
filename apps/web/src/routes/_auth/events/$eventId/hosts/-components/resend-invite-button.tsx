import { Button } from "@bmc/ui/components/button";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Member } from "../../-components/people-types";

export const ResendInviteButton = ({ member }: { member: Member }) => {
  const resend = useMutation(
    orpc.eventMember.resendInvite.mutationOptions({
      onSuccess: () => {
        toast.success(`Invite sent again to ${member.email}`);
      },
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't resend the invite."));
      },
    })
  );
  const handleClick = () => {
    resend.mutate({ eventId: member.eventId, memberId: member.id });
  };

  return (
    <Button disabled={resend.isPending} onClick={handleClick} variant="ghost">
      Resend invite
    </Button>
  );
};
