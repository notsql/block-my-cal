import type { AppRouterClient } from "@bmc/api/router";

export type Meeting = Awaited<
  ReturnType<AppRouterClient["meeting"]["list"]>
>[number];

export type MeetingGuest = Meeting["guests"][number];

export type MeetingOptions = Awaited<
  ReturnType<AppRouterClient["meetingEdit"]["options"]>
>[number];
