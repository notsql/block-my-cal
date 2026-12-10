import type { GuestStatus } from "@bmc/models/guest";

import type { Guest } from "./guest-types";

export const filterGuests = (
  guests: Guest[],
  query: string,
  status: GuestStatus | null
): Guest[] => {
  const needle = query.trim().toLowerCase();

  return guests.filter(
    (guest) =>
      (status === null || guest.status === status) &&
      (guest.name.toLowerCase().includes(needle) ||
        guest.email.toLowerCase().includes(needle))
  );
};

export const statusCounts = (guests: Guest[]): Map<GuestStatus, number> => {
  const counts = new Map<GuestStatus, number>();

  for (const guest of guests) {
    counts.set(guest.status, (counts.get(guest.status) ?? 0) + 1);
  }

  return counts;
};
