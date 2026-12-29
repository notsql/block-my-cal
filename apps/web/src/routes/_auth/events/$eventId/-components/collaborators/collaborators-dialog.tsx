import { Button } from "@bmc/ui/components/button";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@bmc/ui/components/dialog";
import { useQuery } from "@tanstack/react-query";
import { UserPlusIcon } from "lucide-react";
import { useEffect } from "react";

import { LoadedPart } from "@/components/loaded-part";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { ResponsiveDialogContent } from "@/components/responsive-dialog-content";
import { WithTooltip } from "@/components/with-tooltip";
import { orpc } from "@/utils/orpc";

import { collaboratorsContentCode } from "./load-collaborators-content";

// Everyone running the event, and a way to bring more people in.
export const CollaboratorsDialog = ({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) => {
  const teams = useQuery(orpc.team.list.queryOptions({ input: { eventId } }));
  const members = useQuery(
    orpc.eventMember.list.queryOptions({ input: { eventId } })
  );

  // Normally there before anyone opens the dialog.
  useEffect(() => {
    collaboratorsContentCode.load();
  }, []);

  return (
    <ResponsiveDialog>
      <WithTooltip label="Collaborators">
        <DialogTrigger
          render={
            <Button aria-label="Collaborators" size="icon" variant="outline" />
          }
        >
          <UserPlusIcon aria-hidden="true" />
        </DialogTrigger>
      </WithTooltip>
      <ResponsiveDialogContent>
        <DialogHeader>
          <DialogTitle>Collaborators</DialogTitle>
          <DialogDescription>
            Organisers and hosts running this event. Hosts join free, mark when
            they are free and sit on the teams you pick for them.
          </DialogDescription>
        </DialogHeader>
        <LoadedPart code={collaboratorsContentCode} skeletonClass="h-80 w-full">
          {(CollaboratorsContent) => (
            <CollaboratorsContent
              eventId={eventId}
              members={members.data}
              teams={teams.data}
              userId={userId}
            />
          )}
        </LoadedPart>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
};
