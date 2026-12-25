import type { Team } from "../people-types";
import { guestLabel } from "./guest-label";
import type { Guest } from "./guest-types";
import type { Meeting } from "./meeting-types";
import { TeamDots } from "./team-dots";

// Who the guest is, with a dot for each team they meet: their meeting's teams once they
// have one.
export const GuestCell = ({
  guest,
  meeting,
  teams,
}: {
  guest: Guest;
  meeting: Meeting | null;
  teams: Team[];
}) => (
  <th className="px-2 py-2 text-left font-normal" scope="row">
    <span className="flex flex-wrap items-center gap-1">
      <span className="font-medium">{guestLabel(guest)}</span>
      <TeamDots teamIds={meeting?.teamIds ?? guest.teamIds} teams={teams} />
    </span>
    {guest.name === "" ? null : (
      <span className="text-muted-foreground block text-xs">{guest.email}</span>
    )}
  </th>
);
