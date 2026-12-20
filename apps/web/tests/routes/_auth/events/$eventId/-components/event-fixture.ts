import type { EventDetail } from "@/routes/_auth/events/$eventId/-components/event-detail";

export const eventFixture = (
  overrides: Partial<EventDetail> = {}
): EventDetail => ({
  id: "evt_01jh0000000000000000000000",
  name: "Robotics Society Recruitment",
  publicSlug: "robotics-2027",
  slotMinutes: 30,
  mode: "immediate",
  format: "online",
  access: "open",
  groupCap: 1,
  hostsPerTeam: 1,
  maxTeams: null,
  requireRoom: false,
  timeZone: "Asia/Singapore",
  startsOn: "2027-01-09",
  endsOn: "2027-01-23",
  bulkDeadline: null,
  autoReassign: false,
  status: "draft",
  calendarAccountId: null,
  calendarBrokenAt: null,
  calendarEmail: null,
  createdAt: new Date("2026-12-01T00:00:00Z"),
  updatedAt: new Date("2026-12-01T00:00:00Z"),
  role: "organiser",
  ...overrides,
});
