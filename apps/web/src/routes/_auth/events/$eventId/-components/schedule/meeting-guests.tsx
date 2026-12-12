import { CheckIcon } from "lucide-react";

import type { MeetingGuest } from "./meeting-types";

export const MeetingGuests = ({ guests }: { guests: MeetingGuest[] }) => (
  <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
    {guests.map((guest) => (
      <li className="flex min-w-0 items-center gap-1" key={guest.id}>
        <span className="truncate">{guest.name}</span>
        {guest.acceptedAt === null ? null : (
          <>
            <CheckIcon aria-hidden="true" className="text-primary size-3.5" />
            <span className="sr-only">(accepted)</span>
          </>
        )}
      </li>
    ))}
  </ul>
);
