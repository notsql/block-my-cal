import type { Meeting } from "@/routes/_auth/events/$eventId/-components/schedule/meeting-types";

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

// 09/01/2027 10:00–10:30 in Singapore.
export const meetingFixture = (overrides: Partial<Meeting> = {}): Meeting => ({
  endsAt: new Date("2027-01-09T02:30:00Z"),
  eventId: EVENT_ID,
  format: "online",
  guests: [
    {
      acceptedAt: null,
      email: "grace@example.com",
      id: "gst_01jh0000000000000000000001",
      name: "Grace Hopper",
    },
  ],
  hosts: [
    {
      email: "host@example.com",
      memberId: "mbr_01jh0000000000000000000001",
      name: "Hedy Lamarr",
    },
  ],
  id: "mtg_01jh0000000000000000000001",
  needsAttention: false,
  room: null,
  sentAt: null,
  startsAt: new Date("2027-01-09T02:00:00Z"),
  status: "draft",
  teamIds: ["team_01jh0000000000000000000002"],
  ...overrides,
});
