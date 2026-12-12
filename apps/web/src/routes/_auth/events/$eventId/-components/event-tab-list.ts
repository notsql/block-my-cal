export const EVENT_TABS = [
  { label: "Schedule", to: "/events/$eventId" },
  { label: "Availability", to: "/events/$eventId/availability" },
  { label: "Settings", to: "/events/$eventId/settings" },
] as const;
