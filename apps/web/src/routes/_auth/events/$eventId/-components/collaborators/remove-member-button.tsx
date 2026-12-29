import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@bmc/ui/components/alert-dialog";
import { Button } from "@bmc/ui/components/button";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { UserMinusIcon } from "lucide-react";
import { toast } from "sonner";

import { WithTooltip } from "@/components/with-tooltip";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Member } from "../people-types";
import { useEditMembers } from "../use-edit-members";
import { useRefreshPeople } from "../use-refresh-people";

const COPY = {
  you: {
    title: "Leave this event?",
    description:
      "You will lose access to this event. Meetings you are on are fixed or flagged for the organisers. Calendars, spreadsheets and video calls you connected stop.",
    action: "Leave event",
  },
  other: {
    title: "",
    description:
      "They lose access to this event. Meetings they are on are fixed or flagged for you. Calendars, spreadsheets and video calls they connected stop.",
    action: "Remove",
  },
} as const;

export const RemoveMemberButton = ({
  isYou,
  member,
}: {
  isYou: boolean;
  member: Member;
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const refresh = useRefreshPeople();
  const editMembers = useEditMembers();
  const remove = useMutation(
    orpc.eventMember.remove.mutationOptions({
      // Leaving yourself moves you off the event, so only someone else leaves the list early.
      onMutate: async ({ eventId, memberId }) =>
        isYou
          ? undefined
          : await editMembers(eventId, (members) =>
              members.filter(({ id }) => id !== memberId)
            ),
      onSuccess: async () => {
        if (!isYou) {
          await refresh();
          return;
        }

        await queryClient.invalidateQueries({
          queryKey: orpc.event.list.key(),
        });
        navigate({ to: "/events" });
      },
      onError: (error, _removal, undo) => {
        undo?.();
        toast.error(errorMessage(error, "We couldn't remove them."));
      },
    })
  );
  const copy = isYou ? COPY.you : COPY.other;
  const confirm = () => {
    remove.mutate({ eventId: member.eventId, memberId: member.id });
  };

  return (
    <AlertDialog>
      {isYou ? (
        <AlertDialogTrigger render={<Button variant="ghost" />}>
          Leave event
        </AlertDialogTrigger>
      ) : (
        <WithTooltip label={`Remove ${member.email}`}>
          <AlertDialogTrigger
            render={
              <Button
                aria-label={`Remove ${member.email}`}
                size="icon"
                variant="ghost"
              />
            }
          >
            <UserMinusIcon aria-hidden="true" />
          </AlertDialogTrigger>
        </WithTooltip>
      )}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isYou ? copy.title : `Remove ${member.email}?`}
          </AlertDialogTitle>
          <AlertDialogDescription>{copy.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} variant="destructive">
            {copy.action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
