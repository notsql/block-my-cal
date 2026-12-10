export const EVENT_TABS = [
  { label: "Overview", to: "/events/$eventId" },
  { label: "Teams", to: "/events/$eventId/teams" },
  { label: "Hosts", to: "/events/$eventId/hosts" },
  { label: "Settings", to: "/events/$eventId/settings" },
] as const;
