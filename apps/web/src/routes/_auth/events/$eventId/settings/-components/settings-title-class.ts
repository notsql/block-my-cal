export type SettingsTitle =
  "General" | "Interviews" | "Booking" | "Teams" | "Rooms" | "Connectors";

// On a phone, a page's row in the settings list and its heading share a name, so that one
// turns into the other.
export const SETTINGS_TITLE_CLASS: Record<SettingsTitle, string> = {
  General: "max-md:view-transition-title-general",
  Interviews: "max-md:view-transition-title-interviews",
  Booking: "max-md:view-transition-title-booking",
  Teams: "max-md:view-transition-title-teams",
  Rooms: "max-md:view-transition-title-rooms",
  Connectors: "max-md:view-transition-title-connectors",
};
