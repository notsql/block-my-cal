import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@bmc/ui/components/alert-dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { editCache } from "@/lib/edit-cache";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Team } from "../../../-components/people-types";
import { useRefreshPeople } from "../../../-components/use-refresh-people";

export const DeleteTeamDialog = ({
  onOpenChange,
  open,
  team,
}: {
  onOpenChange: (open: boolean) => void;
  open: boolean;
  team: Team;
}) => {
  const queryClient = useQueryClient();
  const refresh = useRefreshPeople();
  const deleteTeam = useMutation(
    orpc.team.delete.mutationOptions({
      onMutate: async ({ teamId }) =>
        await editCache<Team[]>(
          queryClient,
          orpc.team.list.key({ input: { eventId: team.eventId } }),
          (teams) => teams.filter(({ id }) => id !== teamId)
        ),
      onError: (error, _removal, undo) => {
        undo?.();
        toast.error(errorMessage(error, "We couldn't delete the team."));
      },
      onSettled: refresh,
    })
  );
  const confirm = () => {
    deleteTeam.mutate({ eventId: team.eventId, teamId: team.id });
  };

  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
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
