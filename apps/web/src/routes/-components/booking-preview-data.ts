import {
  ChangeScope,
  EventAccess,
  EventFormat,
  EventMode,
  EventStatus,
} from "@bmc/models/event";

import type { PublicEvent } from "@/components/booking/booking-types";

// A made-up event for the landing page's picture of the booking page; not real data.
export const SAMPLE_EVENT: PublicEvent = {
  access: EventAccess.Open,
  allowLateChanges: false,
  bulkDeadline: null,
  changeScope: ChangeScope.TimesAndAnswers,
  endsOn: "2027-01-15",
  endTime: null,
  form: [],
  format: EventFormat.Online,
  formMessage: "",
  maxTeams: null,
  mode: EventMode.Immediate,
  name: "Robotics Society Recruitment",
  publicSlug: "robotics-2027",
  slotMinutes: 30,
  startsOn: "2027-01-11",
  startTime: null,
  status: EventStatus.Open,
  teams: [
    { id: "sample-design", name: "Design" },
    { id: "sample-engineering", name: "Engineering" },
  ],
  thankYouMessage: "",
  timeZone: "Asia/Singapore",
  verifyEmail: false,
};

// Half-hour starts, in UTC, when both sample teams can staff a panel.
const startsBetween = (from: string, until: string): Date[] => {
  const starts: Date[] = [];
  const end = new Date(until).getTime();

  for (let at = new Date(from).getTime(); at < end; at += 30 * 60_000) {
    starts.push(new Date(at));
  }

  return starts;
};

// Singapore time: Mon 10:00-11:30, Tue 11:00-12:30, Wed 10:30-12:00.
export const SAMPLE_SLOTS: Date[] = [
  ...startsBetween("2027-01-11T02:00:00Z", "2027-01-11T03:30:00Z"),
  ...startsBetween("2027-01-12T03:00:00Z", "2027-01-12T04:30:00Z"),
  ...startsBetween("2027-01-13T02:30:00Z", "2027-01-13T04:00:00Z"),
];

export const SAMPLE_DAYS = ["2027-01-11", "2027-01-12", "2027-01-13"];

export const SAMPLE_PICKED = new Set([
  "2027-01-11T02:30:00.000Z",
  "2027-01-12T03:30:00.000Z",
]);
