import type { PublicEvent } from "@/components/booking/booking-types";
import type { FormSection } from "@/components/booking/form-answers";

// A step for one of the form's sections has the section's ID instead.
export const StepId = {
  Details: "details",
  Review: "review",
  Teams: "teams",
  Times: "times",
} as const;

export const SECTION_HEADING_ID = "section-heading";

// Where focus lands on arriving at a step: only the current one's heading is on the page.
export const STEP_HEADING = `#details-heading, #${SECTION_HEADING_ID}, #teams-heading, #times-heading, #review-heading`;

export interface BookingStep {
  id: string;
  label: string;
  // The part of the form it asks.
  part?: FormSection;
}

// Who to meet is asked only when there is a choice: one team, or none (All), is chosen for them.
export const stepsOf = (
  event: PublicEvent,
  sections: FormSection[]
): BookingStep[] => [
  { id: StepId.Details, label: "Details" },
  ...sections.map((part) => ({
    id: part.section.id,
    label: part.section.label,
    part,
  })),
  ...(event.teams.length > 1 ? [{ id: StepId.Teams, label: "Who" }] : []),
  { id: StepId.Times, label: "Times" },
  { id: StepId.Review, label: "Review" },
];
