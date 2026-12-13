import { MemberStatus } from "@bmc/models/event-member";
import { Badge } from "@bmc/ui/components/badge";
import { CircleAlertIcon } from "lucide-react";

import { isUnplacedHost } from "../member-access";
import type { Member, Team } from "../people-types";
import { MemberRoleSelect } from "./member-role-select";
import { MemberTeamsMenu } from "./member-teams-menu";
import { RemoveMemberButton } from "./remove-member-button";
import { ResendInviteButton } from "./resend-invite-button";

export const MemberRow = ({
  canDemote,
  canRemove,
  isYou,
  member,
  teams,
}: {
  // False for the last active organiser, who cannot become a host.
  canDemote: boolean;
  canRemove: boolean;
  isYou: boolean;
  member: Member;
  teams: Team[];
}) => {
  const invited = member.status === MemberStatus.Invited;

  return (
    <li className="flex flex-col gap-3 py-3 pr-2 pl-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
          <span className="truncate">{member.email}</span>
          {isYou ? <Badge variant="secondary">You</Badge> : null}
        </span>
        {invited ? (
          <span className="flex">
            <Badge variant="outline">Invited</Badge>
          </span>
        ) : null}
        {isUnplacedHost(member) ? (
          <span className="text-muted-foreground flex items-center gap-1.5 text-sm">
            <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
            Not on a team yet, so they won't be scheduled.
          </span>
        ) : null}
      </div>
      <div className="flex items-center gap-1">
        {invited ? <ResendInviteButton member={member} /> : null}
        <MemberRoleSelect canDemote={canDemote} member={member} />
        <MemberTeamsMenu member={member} teams={teams} />
        {canRemove ? (
          <RemoveMemberButton isYou={isYou} member={member} />
        ) : null}
      </div>
    </li>
  );
};
