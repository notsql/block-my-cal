import { EventFormat } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";

import type { EventDetail } from "./event-detail";

const ROOMS = "/events/$eventId/rooms";

export const EVENT_TABS = [
  { label: "Overview", to: "/events/$eventId" },
  { label: "Guests", to: "/events/$eventId/guests" },
  { label: "Meetings", to: "/events/$eventId/meetings" },
  { label: "Teams", to: "/events/$eventId/teams" },
  { label: "Hosts", to: "/events/$eventId/hosts" },
  { label: "Availability", to: "/events/$eventId/availability" },
  { label: "Rooms", to: ROOMS },
  { label: "Settings", to: "/events/$eventId/settings" },
] as const;

export type EventTab = (typeof EVENT_TABS)[number];

// Rooms matter only when people meet in person, and only organisers set them up.
export const visibleTabs = (
  event: Pick<EventDetail, "format" | "role">
): EventTab[] => {
  const usesRooms =
    event.format !== EventFormat.Online && event.role === MemberRole.Organiser;

  return EVENT_TABS.filter((tab) => usesRooms || tab.to !== ROOMS);
};
