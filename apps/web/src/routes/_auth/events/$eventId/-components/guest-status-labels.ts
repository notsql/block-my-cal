import { GuestStatus } from "@bmc/models/guest";

// In the order a guest moves through them.
export const GUEST_STATUS_LABELS: [GuestStatus, string][] = [
  [GuestStatus.Invited, "Invited"],
  [GuestStatus.Submitted, "Waiting for a meeting"],
  [GuestStatus.Drafted, "Scheduled"],
  [GuestStatus.Sent, "Contacted"],
  [GuestStatus.Accepted, "Confirmed"],
  [GuestStatus.Unassigned, "No slot found"],
  [GuestStatus.Cancelled, "Cancelled"],
];
