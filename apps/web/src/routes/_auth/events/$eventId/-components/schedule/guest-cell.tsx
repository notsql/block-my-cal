import { EmailText } from "@/components/email-text";

import type { Team } from "../people-types";
import { GuestLink } from "./guest-link";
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
      <GuestLink guest={guest} />
      <TeamDots teamIds={meeting?.teamIds ?? guest.teamIds} teams={teams} />
    </span>
    {guest.name === "" ? null : (
      <EmailText
        className="text-muted-foreground text-xs"
        email={guest.email}
      />
    )}
  </th>
);
