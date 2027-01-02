import type { SettingsTitle } from "./settings-title-class";

export type SettingsFormPage = "general" | "interviews" | "booking";

export const PAGE_INTROS: Record<
  SettingsFormPage,
  { description: string; title: SettingsTitle }
> = {
  general: {
    description: "The event's name, dates and time zone.",
    title: "General",
  },
  interviews: {
    description:
      "How long they run, where they happen and who is on the panel.",
    title: "Interviews",
  },
  booking: {
    description: "Who can book, and when meetings are drafted.",
    title: "Booking",
  },
};
