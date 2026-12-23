import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import { ConnectorKind } from "@bmc/models/connector";
import { JobKind } from "@bmc/models/job";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingStatus } from "@bmc/models/meeting";
import { z } from "zod";

import {
  enqueueSheetSync,
  releaseCalendars,
} from "../../services/connection.service";
import { jobHandler, runJobsInOrder } from "../../services/job.service";
import {
  setCalendarEvent,
  setMeetingLinks,
} from "../../services/meeting.service";
import type { CalendarSync } from "../shared/calendar";
import {
  calendarSyncPayload,
  confirmByEmail,
  linkCalendar,
  readCalendarState,
} from "../shared/calendar";
import { runAsAccount } from "../shared/run-as-account";
import type { CalendarPlan } from "../video/video.service";
import { planCalendar } from "../video/video.service";
import type { CalendarClient, CalendarMeeting } from "./client";
import { CalendarAccessError, calendarEventIdFor } from "./client";

// Sent meetings on the organiser's Google Calendar, kept in step through the job queue.

const removalPayload = z.object({
  accountId: z.string(),
  meetingId: z.string(),
});

const toCalendarMeeting = (
  event: Event,
  found: MeetingView,
  request: { eventId: string; plan: CalendarPlan }
): CalendarMeeting => ({
  eventId: request.eventId,
  conferenceRequestId: found.id,
  summary: `${event.name}: ${found.guests.map(({ name }) => name).join(", ")}`,
  description: "Arranged with notcal.",
  startsAt: found.startsAt,
  endsAt: found.endsAt,
  timeZone: event.timeZone,
  location: request.plan.place,
  online: request.plan.makesCall,
  attendees: request.plan.attendees,
});

// Makes the calendar match the meeting as it is now. It goes on once a guest accepts, then
// follows every change; cancelled, it comes off.
const syncMeeting = async (
  db: Database,
  calendar: CalendarClient,
  request: CalendarSync
): Promise<void> => {
  const { eventId, meetingId } = request;
  const state = await readCalendarState(
    db,
    ConnectorKind.GoogleCalendar,
    request
  );

  if (!state) {
    return;
  }

  const { connections, event, found, linked, links } = state;
  const target = {
    accountId: linked.accountId,
    kind: ConnectorKind.GoogleCalendar,
  };
  const onCalendar = links.calendarEvents[ConnectorKind.GoogleCalendar] ?? null;

  if (found?.status !== MeetingStatus.Sent) {
    if (onCalendar === null) {
      return;
    }

    await runAsAccount(db, target, async (account) => {
      await calendar.remove(account, onCalendar);
      await Promise.all([
        setCalendarEvent(db, {
          eventId: null,
          kind: ConnectorKind.GoogleCalendar,
          meetingId,
        }),
        setMeetingLinks(db, meetingId, { meetUrl: null, videoProvider: null }),
      ]);
    });
    await enqueueSheetSync(db, eventId);
    return;
  }

  const accepted = found.guests.some(({ acceptedAt }) => acceptedAt);

  if (onCalendar === null && !accepted) {
    return;
  }

  const onGoogle = onCalendar ?? calendarEventIdFor(meetingId);
  const plan = planCalendar(ConnectorKind.GoogleCalendar, {
    alone: request.alone,
    connections,
    event,
    found,
    links,
  });

  // Making the call, or giving up on it, queues this again.
  if (plan.waits) {
    return;
  }

  let callChanged = false;

  try {
    await runAsAccount(db, target, async (account) => {
      const made = await calendar.upsert(
        account,
        toCalendarMeeting(event, found, { eventId: onGoogle, plan })
      );
      await setCalendarEvent(db, {
        eventId: onGoogle,
        kind: ConnectorKind.GoogleCalendar,
        meetingId,
      });

      if (!plan.makesCall) {
        return;
      }

      callChanged = made.meetUrl !== links.meetUrl;
      await setMeetingLinks(db, meetingId, { meetUrl: made.meetUrl });
    });
  } catch (error) {
    if (
      error instanceof CalendarAccessError &&
      onCalendar === null &&
      linked.brokenAt === null
    ) {
      await confirmByEmail(db, ConnectorKind.GoogleCalendar, {
        connections,
        event,
        found,
      });
    }

    throw error;
  }

  // The other calendar shows the Meet link this one just made.
  if (callChanged) {
    await releaseCalendars(db, {
      eventId,
      kinds: [ConnectorKind.OutlookCalendar],
      meetingId,
    });
  }

  // The sheet shows the join link, which Google only gives now.
  await enqueueSheetSync(db, eventId);
};

export const runCalendarJobs = async (
  db: Database,
  calendar: CalendarClient
): Promise<number> =>
  await runJobsInOrder(db, [
    jobHandler(JobKind.CalendarUpsert, calendarSyncPayload, (sync) =>
      syncMeeting(db, calendar, sync)
    ),
    jobHandler(JobKind.CalendarCancel, removalPayload, async (removal) => {
      await runAsAccount(
        db,
        { accountId: removal.accountId, kind: ConnectorKind.GoogleCalendar },
        (account) =>
          calendar.remove(account, calendarEventIdFor(removal.meetingId))
      );
    }),
  ]);

export const linkEventCalendar = async (
  db: Database,
  request: { eventId: string; now: Date; userId: string }
): Promise<void> =>
  await linkCalendar(db, ConnectorKind.GoogleCalendar, request);
