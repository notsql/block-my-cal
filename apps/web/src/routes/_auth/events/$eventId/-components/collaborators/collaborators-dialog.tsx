import { Button } from "@bmc/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@bmc/ui/components/dialog";
import { Separator } from "@bmc/ui/components/separator";
import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { UserPlusIcon } from "lucide-react";

import { WithTooltip } from "@/components/with-tooltip";
import { orpc } from "@/utils/orpc";

import { canRemoveMember } from "../member-access";
import { InviteForm } from "./invite-form";
import { MemberRow } from "./member-row";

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

  return (
    <Dialog>
      <WithTooltip label="Collaborators">
        <DialogTrigger
          render={
            <Button aria-label="Collaborators" size="icon" variant="outline" />
          }
        >
          <UserPlusIcon aria-hidden="true" />
        </DialogTrigger>
      </WithTooltip>
      <DialogContent className="gap-5 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Collaborators</DialogTitle>
          <DialogDescription>
            Organisers and hosts running this event. Hosts join free, mark when
            they are free and sit on the teams you pick for them.
          </DialogDescription>
        </DialogHeader>
        <InviteForm eventId={eventId} />
        <Separator />
        {teams.data === undefined || members.data === undefined ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <ul className="-mx-4 max-h-80 divide-y overflow-y-auto">
            {members.data.map((member) => (
              <MemberRow
                canDemote={canRemoveMember(members.data, member)}
                canRemove={canRemoveMember(members.data, member)}
                isYou={member.userId === userId}
                key={member.id}
                member={member}
                teams={teams.data}
              />
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
};
