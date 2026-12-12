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
