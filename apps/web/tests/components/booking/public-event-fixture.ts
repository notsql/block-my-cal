import type { PublicEvent } from "@/components/booking/booking-types";

export const SLUG = "robotics-2027";

export const MECHANICAL = "team_01jh0000000000000000000001";
export const SOFTWARE = "team_01jh0000000000000000000002";

export const publicEventFixture = (
  overrides: Partial<PublicEvent> = {}
): PublicEvent => ({
  access: "open",
  allowLateChanges: false,
  bulkDeadline: null,
  changeScope: "times_and_answers",
  endsOn: "2027-01-23",
  endTime: null,
  form: [],
  format: "online",
  formMessage: "",
  maxTeams: null,
  mode: "immediate",
  name: "Robotics Society Recruitment",
  publicSlug: SLUG,
  slotMinutes: 30,
  startsOn: "2027-01-09",
  startTime: null,
  status: "open",
  teams: [
    { id: MECHANICAL, name: "Mechanical" },
    { id: SOFTWARE, name: "Software" },
  ],
  thankYouMessage: "",
  timeZone: "Asia/Singapore",
  verifyEmail: false,
  ...overrides,
});
