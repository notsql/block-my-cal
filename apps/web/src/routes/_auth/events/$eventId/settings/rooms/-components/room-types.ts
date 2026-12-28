import type { AppRouterClient } from "@bmc/api/router";

import type { EventDetail } from "../../../-components/event-detail";

export type Room = Awaited<ReturnType<AppRouterClient["room"]["list"]>>[number];

// What adding a room needs to know of its event, to set when the room is free.
export type RoomEvent = Pick<
  EventDetail,
  | "endsOn"
  | "endTime"
  | "format"
  | "id"
  | "slotMinutes"
  | "startsOn"
  | "startTime"
  | "timeZone"
>;
