import {
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@bmc/ui/components/item";

import { EmailText } from "@/components/email-text";
import { useFormat } from "@/components/use-format";

import type { Team } from "../people-types";
import { createdDay } from "./created-day";
import { GuestLink } from "./guest-link";
import { GuestName } from "./guest-name";
import type { Guest } from "./guest-types";
import type { Meeting } from "./meeting-types";
import { TeamDots } from "./team-dots";

// Who the guest is, with a dot for each team they meet: their meeting's teams once they
// have one, and the day they were created. The name carries nameId, so the guest's item is named for them.
export const GuestSummary = ({
  guest,
  meeting,
  nameId,
  selecting,
  teams,
  timeZone,
}: {
  guest: Guest;
  meeting: Meeting | null;
  nameId: string;
  // Plain text while the phone's guests are being selected.
  selecting: boolean;
  teams: Team[];
  timeZone: string;
}) => {
  const format = useFormat();
  const created = createdDay(guest, timeZone, format);

  return (
    <ItemContent className="min-w-0 gap-0.5">
      <ItemTitle className="max-w-full gap-1">
        {selecting ? (
          <span className="min-w-0" id={nameId}>
            <GuestName guest={guest} />
          </span>
        ) : (
          <GuestLink guest={guest} id={nameId} />
        )}
        <TeamDots teamIds={meeting?.teamIds ?? guest.teamIds} teams={teams} />
      </ItemTitle>
      {guest.name === "" ? null : (
        <ItemDescription className="text-xs">
          <EmailText email={guest.email} />
        </ItemDescription>
      )}
      {created === null ? null : (
        <ItemDescription className="text-xs tabular-nums">
          Created {created}
        </ItemDescription>
      )}
    </ItemContent>
  );
};
