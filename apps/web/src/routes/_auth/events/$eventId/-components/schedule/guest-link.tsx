import { Link } from "@tanstack/react-router";

import { guestLabel } from "./guest-label";
import type { Guest } from "./guest-types";
import { keepView } from "./schedule-view";

// A guest's name, which opens their page.
export const GuestLink = ({ guest, id }: { guest: Guest; id?: string }) => (
  <Link
    className="focus-visible:ring-ring/50 rounded-sm font-medium outline-none hover:underline hover:underline-offset-4 focus-visible:ring-3"
    id={id}
    params={{ eventId: guest.eventId, guestId: guest.id }}
    search={keepView}
    to="/events/$eventId/responses/$guestId"
  >
    {guestLabel(guest)}
  </Link>
);
