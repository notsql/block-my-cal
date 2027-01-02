import { MemberRole } from "@bmc/models/event-member";
import { Separator } from "@bmc/ui/components/separator";
import { Skeleton } from "@bmc/ui/components/skeleton";

import { useListMotion } from "@/components/use-list-motion";

import { canRemoveMember, isOrganiser } from "../member-access";
import type { Member, Team } from "../people-types";
import { InviteForm } from "./invite-form";
import { MemberRow } from "./member-row";

// The Collaborators dialog under its title: inviting people, and those already there.
export const CollaboratorsContent = ({
  eventId,
  members,
  teams,
  userId,
}: {
  eventId: string;
  // Undefined until loaded, as are the teams.
  members: Member[] | undefined;
  teams: Team[] | undefined;
  userId: string;
}) => {
  const list = useListMotion<HTMLUListElement>(members);
  const youOrganise = isOrganiser(members, userId);

  return (
    <>
      <InviteForm canInviteOrganisers={youOrganise} eventId={eventId} />
      <Separator />
      {teams === undefined || members === undefined ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <ul
          className="-mx-4 divide-y sm:max-h-80 sm:overflow-y-auto"
          ref={list}
        >
          {members.map((member) => (
            <MemberRow
              canChangeRole={youOrganise}
              canDemote={canRemoveMember(members, member)}
              canRemove={
                (youOrganise || member.role === MemberRole.Host) &&
                canRemoveMember(members, member)
              }
              isYou={member.userId === userId}
              key={member.id}
              member={member}
              teams={teams}
            />
          ))}
        </ul>
      )}
    </>
  );
};
