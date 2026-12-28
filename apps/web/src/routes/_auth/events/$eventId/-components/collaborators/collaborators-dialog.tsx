import { MemberRole } from "@bmc/models/event-member";
import { Button } from "@bmc/ui/components/button";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@bmc/ui/components/dialog";
import { Separator } from "@bmc/ui/components/separator";
import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { UserPlusIcon } from "lucide-react";

import { ResponsiveDialog } from "@/components/responsive-dialog";
import { ResponsiveDialogContent } from "@/components/responsive-dialog-content";
import { WithTooltip } from "@/components/with-tooltip";
import { orpc } from "@/utils/orpc";

import { canRemoveMember, isOrganiser } from "../member-access";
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
  const youOrganise = isOrganiser(members.data, userId);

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
        <InviteForm canInviteOrganisers={youOrganise} eventId={eventId} />
        <Separator />
        {teams.data === undefined || members.data === undefined ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <ul className="-mx-4 divide-y sm:max-h-80 sm:overflow-y-auto">
            {members.data.map((member) => (
              <MemberRow
                canChangeRole={youOrganise}
                canDemote={canRemoveMember(members.data, member)}
                canRemove={
                  (youOrganise || member.role === MemberRole.Host) &&
                  canRemoveMember(members.data, member)
                }
                isYou={member.userId === userId}
                key={member.id}
                member={member}
                teams={teams.data}
              />
            ))}
          </ul>
        )}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
};
