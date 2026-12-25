import { GuestStatus } from "@bmc/models/guest";

import type { Guest } from "./guest-types";

// Has chosen times and still has no meeting, so one can be made for them.
export const isWaiting = ({ status }: Pick<Guest, "status">): boolean =>
  status === GuestStatus.Submitted || status === GuestStatus.Unassigned;
