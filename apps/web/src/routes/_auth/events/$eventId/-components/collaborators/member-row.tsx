import { MemberStatus } from "@bmc/models/event-member";
import { Badge } from "@bmc/ui/components/badge";

import type { Member, Team } from "../people-types";
import { MemberRoleSelect } from "./member-role-select";
import { MemberTeamsMenu } from "./member-teams-menu";
import { RemoveMemberButton } from "./remove-member-button";
import { ResendInviteButton } from "./resend-invite-button";
import { ROLE_LABELS } from "./role-labels";

export const MemberRow = ({
  canChangeRole,
  canDemote,
  canRemove,
  isYou,
  member,
  teams,
}: {
  // False for a host, who sees roles as text.
  canChangeRole: boolean;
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
      </div>
      <div className="flex items-center gap-1">
        {invited ? <ResendInviteButton member={member} /> : null}
        {canChangeRole ? (
          <MemberRoleSelect canDemote={canDemote} member={member} />
        ) : (
          <Badge variant="outline">{ROLE_LABELS[member.role]}</Badge>
        )}
        <MemberTeamsMenu member={member} teams={teams} />
        {canRemove ? (
          <RemoveMemberButton isYou={isYou} member={member} />
        ) : null}
      </div>
    </li>
  );
};
