import { Link } from "@tanstack/react-router";

import { guestLabel } from "./guest-label";
import { GuestName } from "./guest-name";
import type { Guest } from "./guest-types";
import { keepView } from "./schedule-view";

// A guest's name, which opens their page.
export const GuestLink = ({ guest, id }: { guest: Guest; id?: string }) => (
  <Link
    // A shortened email is in two parts, which could be read as two words.
    aria-label={guestLabel(guest)}
    className="focus-visible:ring-ring/50 min-w-0 rounded-sm font-medium outline-none hover:underline hover:underline-offset-4 focus-visible:ring-3"
    id={id}
    params={{ eventId: guest.eventId, guestId: guest.id }}
    search={keepView}
    to="/events/$eventId/responses/$guestId"
  >
    <GuestName guest={guest} />
  </Link>
);
