import type { EventSettings } from "@bmc/models/event";
import { ChangeScope, EventAccess } from "@bmc/models/event";

type Rules = Pick<
  EventSettings,
  "access" | "allowedEmails" | "changeScope" | "verifyEmail"
>;

// A list of who can book is only as good as the address given, so it is always verified.
export const hasAllowedList = ({
  allowedEmails,
}: Pick<Rules, "allowedEmails">): boolean => allowedEmails.length > 0;

// Whether only the guest can be the one changing a booking: they came by their own link, or
// have shown that the address is theirs.
export const provesGuests = (settings: Rules): boolean =>
  settings.access === EventAccess.InviteOnly ||
  settings.verifyEmail ||
  hasAllowedList(settings);

export const canGuestsChange = (settings: Rules): boolean =>
  settings.changeScope !== ChangeScope.Nothing && provesGuests(settings);
