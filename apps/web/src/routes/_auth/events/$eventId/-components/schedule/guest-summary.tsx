import {
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@bmc/ui/components/item";

import type { Team } from "../people-types";
import { guestLabel } from "./guest-label";
import { GuestLink } from "./guest-link";
import type { Guest } from "./guest-types";
import type { Meeting } from "./meeting-types";
import { TeamDots } from "./team-dots";

// Who the guest is, with a dot for each team they meet: their meeting's teams once they
// have one. The name carries nameId, so the guest's item is named for them.
export const GuestSummary = ({
  guest,
  meeting,
  nameId,
  selecting,
  teams,
}: {
  guest: Guest;
  meeting: Meeting | null;
  nameId: string;
  // Plain text while the phone's guests are being selected.
  selecting: boolean;
  teams: Team[];
}) => (
  <ItemContent className="min-w-0 gap-0.5">
    <ItemTitle className="gap-1">
      {selecting ? (
        <span id={nameId}>{guestLabel(guest)}</span>
      ) : (
        <GuestLink guest={guest} id={nameId} />
      )}
      <TeamDots teamIds={meeting?.teamIds ?? guest.teamIds} teams={teams} />
    </ItemTitle>
    {guest.name === "" ? null : (
      <ItemDescription className="truncate text-xs">
        {guest.email}
      </ItemDescription>
    )}
  </ItemContent>
);
