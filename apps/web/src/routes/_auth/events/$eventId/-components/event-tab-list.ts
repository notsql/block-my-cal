export const EVENT_TABS = [
  { label: "Form", to: "/events/$eventId/form" },
  { label: "Responses", to: "/events/$eventId/responses" },
  { label: "Availability", to: "/events/$eventId/availability" },
  { label: "Settings", to: "/events/$eventId/settings" },
] as const;

export type EventTab = (typeof EVENT_TABS)[number]["to"];

// Shared by the tabs and their outline.
export const EVENT_TAB_LIST_CLASS =
  "h-11 w-full justify-start overflow-x-auto md:h-14 md:w-auto";
