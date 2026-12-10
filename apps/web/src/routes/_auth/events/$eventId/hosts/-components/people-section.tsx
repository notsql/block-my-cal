import { canRemoveMember } from "../../-components/member-access";
import type { Member, Team } from "../../-components/people-types";
import { InviteDialog } from "./invite-dialog";
import { MemberRow } from "./member-row";

export const PeopleSection = ({
  eventId,
  members,
  teams,
  userId,
}: {
  eventId: string;
  members: Member[];
  teams: Team[];
  userId: string;
}) => (
  <section aria-labelledby="people-heading" className="flex flex-col gap-4">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold" id="people-heading">
          Hosts and organisers
        </h2>
        <p className="text-muted-foreground text-sm">
          Hosts mark when they are free and sit on the teams you pick for them.
        </p>
      </div>
      <InviteDialog eventId={eventId} />
    </div>
    <ul className="divide-y rounded-xl border">
      {members.map((member) => (
        <MemberRow
          canRemove={canRemoveMember(members, member)}
          isYou={member.userId === userId}
          key={member.id}
          member={member}
          teams={teams}
        />
      ))}
    </ul>
  </section>
);
