export const EVENT_TABS = [
  { label: "Form", to: "/events/$eventId/form" },
  { label: "Responses", to: "/events/$eventId/responses" },
  { label: "Availability", to: "/events/$eventId/availability" },
  { label: "Settings", to: "/events/$eventId/settings" },
] as const;
