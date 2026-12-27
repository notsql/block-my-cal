import type { EventSettings } from "@bmc/models/event";

import { toZonedClockTime } from "@/lib/zoned-clock-time";

import type { EventDetail } from "../../-components/event-detail";

// The form edits settings, not the stored row: the deadline becomes clock time in the event's zone.
export const eventToSettings = (event: EventDetail): EventSettings => ({
  name: event.name,
  startsOn: event.startsOn,
  endsOn: event.endsOn,
  startTime: event.startTime,
  endTime: event.endTime,
  slotMinutes: event.slotMinutes,
  format: event.format,
  access: event.access,
  mode: event.mode,
  bulkDeadline:
    event.bulkDeadline === null
      ? null
      : toZonedClockTime(event.bulkDeadline, event.timeZone),
  timeZone: event.timeZone,
  groupCap: event.groupCap,
  hostsPerTeam: event.hostsPerTeam,
  maxTeams: event.maxTeams,
  requireRoom: event.requireRoom,
  autoReassign: event.autoReassign,
  allowedEmails: event.allowedEmails,
  verifyEmail: event.verifyEmail,
  allowChanges: event.allowChanges,
  allowLateChanges: event.allowLateChanges,
  thankYouMessage: event.thankYouMessage,
});
