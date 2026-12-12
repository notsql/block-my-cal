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
import { useMutation } from "@tanstack/react-query";
import { Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { WithTooltip } from "@/components/with-tooltip";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Team } from "../../../-components/people-types";
import { useRefreshPeople } from "../../../-components/use-refresh-people";

export const DeleteTeamButton = ({ team }: { team: Team }) => {
  const refresh = useRefreshPeople();
  const deleteTeam = useMutation(
    orpc.team.delete.mutationOptions({
      onSuccess: refresh,
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't delete the team."));
      },
    })
  );
  const confirm = () => {
    deleteTeam.mutate({ eventId: team.eventId, teamId: team.id });
  };

  return (
    <AlertDialog>
      <WithTooltip label={`Delete ${team.name}`}>
        <AlertDialogTrigger
          render={
            <Button
              aria-label={`Delete ${team.name}`}
              size="icon"
              variant="ghost"
            />
          }
        >
          <Trash2Icon aria-hidden="true" />
        </AlertDialogTrigger>
      </WithTooltip>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {team.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Hosts stop interviewing for it. A team guests have already chosen
            cannot be deleted.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep team</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} variant="destructive">
            Delete team
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
