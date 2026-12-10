import { formatDateTime } from "@/lib/format";

import type { Team } from "../../-components/people-types";
import { TeamNames } from "../../-components/team-names";
import { GuestStatusBadge } from "./guest-status-badge";

import type { Guest } from "./guest-types";
import { RemoveGuestButton } from "./remove-guest-button";

const plural = new Intl.PluralRules("en-GB");

const slotCount = (count: number): string =>
  plural.select(count) === "one" ? "1 slot" : `${count} slots`;

export const GuestRow = ({
  canRemove,
  guest,
  teams,
  timeZone,
}: {
  canRemove: boolean;
  guest: Guest;
  teams: Team[];
  timeZone: string;
}) => (
  <li className="flex items-start justify-between gap-3 py-3 pr-2 pl-4">
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="truncate text-sm font-medium">{guest.name}</span>
        <GuestStatusBadge status={guest.status} />
      </div>
      <span className="text-muted-foreground truncate text-sm">
        {guest.email}
      </span>
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <TeamNames teamIds={guest.teamIds} teams={teams} />
        {guest.slotStarts.length > 0 ? (
          <span className="tabular-nums">
            {slotCount(guest.slotStarts.length)}
          </span>
        ) : null}
        {guest.submittedAt === null ? null : (
          <span className="tabular-nums">
            Booked {formatDateTime(guest.submittedAt, timeZone)}
          </span>
        )}
      </div>
    </div>
    {canRemove ? <RemoveGuestButton guest={guest} /> : null}
  </li>
);
