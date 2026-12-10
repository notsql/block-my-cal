import { GuestStatus } from "@bmc/models/guest";

// In the order a guest moves through them.
export const GUEST_STATUS_LABELS: [GuestStatus, string][] = [
  [GuestStatus.Invited, "Invited"],
  [GuestStatus.Submitted, "Waiting for a meeting"],
  [GuestStatus.Drafted, "Meeting drafted"],
  [GuestStatus.Sent, "Meeting sent"],
  [GuestStatus.Accepted, "Accepted"],
  [GuestStatus.Unassigned, "No slot found"],
  [GuestStatus.Cancelled, "Cancelled"],
];

const plural = new Intl.PluralRules("en-GB");

export const attentionMessage = (count: number): string => {
  if (count === 0) {
    return "Nothing needs your attention";
  }

  return plural.select(count) === "one"
    ? "1 meeting needs your attention"
    : `${count} meetings need your attention`;
};

export const meetingCountLabel = (count: number): string =>
  plural.select(count) === "one" ? "1 meeting" : `${count} meetings`;
