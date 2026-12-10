import { EventAccess } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import type { GuestStatus } from "@bmc/models/guest";
import { useState } from "react";

import type { EventDetail } from "../../-components/event-detail";
import type { Team } from "../../-components/people-types";
import { filterGuests, statusCounts } from "./filter-guests";
import { GuestFilters } from "./guest-filters";
import { GuestRow } from "./guest-row";
import type { Guest } from "./guest-types";
import { InviteGuestDialog } from "./invite-guest-dialog";

const EMPTY_CLASS =
  "text-muted-foreground rounded-xl border border-dashed px-4 py-6 text-center text-sm";

export const GuestsSection = ({
  event,
  guests,
  teams,
}: {
  event: EventDetail;
  guests: Guest[];
  teams: Team[];
}) => {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<GuestStatus | null>(null);

  const isOrganiser = event.role === MemberRole.Organiser;
  const canInvite = isOrganiser && event.access === EventAccess.InviteOnly;
  const shown = filterGuests(guests, query, status);

  return (
    <section aria-labelledby="guests-heading" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold" id="guests-heading">
            Guests
          </h2>
          <p className="text-muted-foreground text-sm">
            Everyone who has booked
            {canInvite ? " or been invited" : ""}, and where their meeting
            stands.
          </p>
        </div>
        {canInvite ? <InviteGuestDialog eventId={event.id} /> : null}
      </div>

      {guests.length === 0 ? (
        <p className={EMPTY_CLASS}>No guests yet.</p>
      ) : (
        <>
          <GuestFilters
            counts={statusCounts(guests)}
            onQueryChange={setQuery}
            onStatusChange={setStatus}
            query={query}
            status={status}
            total={guests.length}
          />
          {shown.length === 0 ? (
            <p className={EMPTY_CLASS}>No guests match.</p>
          ) : (
            <ul className="divide-y rounded-xl border">
              {shown.map((guest) => (
                <GuestRow
                  canRemove={isOrganiser}
                  guest={guest}
                  key={guest.id}
                  teams={teams}
                  timeZone={event.timeZone}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
};
