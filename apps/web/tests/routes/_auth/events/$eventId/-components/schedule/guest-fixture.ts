import type { Guest } from "@/routes/_auth/events/$eventId/-components/schedule/guest-types";

export const EVENT_ID = "evt_01jh0000000000000000000000";

export const teams = [
  {
    eventId: EVENT_ID,
    id: "team_01jh0000000000000000000001",
    name: "Mechanical",
  },
  {
    eventId: EVENT_ID,
    id: "team_01jh0000000000000000000002",
    name: "Software",
  },
];

export const guestFixture = (overrides: Partial<Guest> = {}): Guest => ({
  email: "grace@example.com",
  eventId: EVENT_ID,
  id: "gst_01jh0000000000000000000001",
  meetingId: null,
  name: "Grace Hopper",
  slotStarts: [],
  status: "submitted",
  submittedAt: new Date("2027-01-08T10:05:00Z"),
  teamIds: ["team_01jh0000000000000000000002"],
  // 09:00 to 10:00 and 11:10 to 11:55 in Singapore.
  times: [
    {
      startsAt: new Date("2027-01-09T01:00:00Z"),
      endsAt: new Date("2027-01-09T02:00:00Z"),
    },
    {
      startsAt: new Date("2027-01-09T03:10:00Z"),
      endsAt: new Date("2027-01-09T03:55:00Z"),
    },
  ],
  ...overrides,
});
