import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import { ConnectorKind } from "@bmc/models/connector";
import { JobKind } from "@bmc/models/job";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingStatus } from "@bmc/models/meeting";
import { z } from "zod";

import { enqueueSheetSync } from "../../services/connection.service";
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
import type { OutlookClient, OutlookMeeting } from "./client";
import { OutlookAccessError } from "./client";

// Sent meetings on the organiser's Outlook calendar, kept in step through the job queue beside
// Google Calendar's, so an event can be on both.

const removalPayload = z.object({
  accountId: z.string(),
  eventId: z.string(),
});

const toOutlookMeeting = (
  event: Event,
  found: MeetingView,
  request: { eventId: string | null; plan: CalendarPlan }
): OutlookMeeting => ({
  eventId: request.eventId,
  transactionId: found.id,
  summary: `${event.name}: ${found.guests.map(({ name }) => name).join(", ")}`,
  description: "Arranged with notcal.",
  startsAt: found.startsAt,
  endsAt: found.endsAt,
  location: request.plan.place,
  attendees: request.plan.attendees,
});

// Makes Outlook match the meeting as it is now. It goes on once a guest accepts, then
// follows every change; cancelled, it comes off.
const syncMeeting = async (
  db: Database,
  outlook: OutlookClient,
  request: CalendarSync
): Promise<void> => {
  const { eventId, meetingId } = request;
  const state = await readCalendarState(
    db,
    ConnectorKind.OutlookCalendar,
    request
  );

  if (!state) {
    return;
  }

  const { connections, event, found, linked, links } = state;
  const target = {
    accountId: linked.accountId,
    kind: ConnectorKind.OutlookCalendar,
  };
  const onOutlook = links.calendarEvents[ConnectorKind.OutlookCalendar] ?? null;

  if (found?.status !== MeetingStatus.Sent) {
    if (onOutlook === null) {
      return;
    }

    await runAsAccount(db, target, async (account) => {
      await outlook.remove(account, onOutlook);
      await Promise.all([
        setCalendarEvent(db, {
          eventId: null,
          kind: ConnectorKind.OutlookCalendar,
          meetingId,
        }),
        setMeetingLinks(db, meetingId, { meetUrl: null, videoProvider: null }),
      ]);
    });
    await enqueueSheetSync(db, eventId);
    return;
  }

  const accepted = found.guests.some(({ acceptedAt }) => acceptedAt);

  if (onOutlook === null && !accepted) {
    return;
  }

  const plan = planCalendar(ConnectorKind.OutlookCalendar, {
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

  try {
    await runAsAccount(db, target, async (account) => {
      const { eventId: made } = await outlook.upsert(
        account,
        toOutlookMeeting(event, found, { eventId: onOutlook, plan })
      );

      await setCalendarEvent(db, {
        eventId: made,
        kind: ConnectorKind.OutlookCalendar,
        meetingId,
      });
    });
  } catch (error) {
    if (
      error instanceof OutlookAccessError &&
      onOutlook === null &&
      linked.brokenAt === null
    ) {
      await confirmByEmail(db, ConnectorKind.OutlookCalendar, {
        connections,
        event,
        found,
      });
    }

    throw error;
  }
};

export const runOutlookJobs = async (
  db: Database,
  outlook: OutlookClient
): Promise<number> =>
  await runJobsInOrder(db, [
    jobHandler(JobKind.OutlookUpsert, calendarSyncPayload, (sync) =>
      syncMeeting(db, outlook, sync)
    ),
    jobHandler(JobKind.OutlookCancel, removalPayload, async (removal) => {
      await runAsAccount(
        db,
        { accountId: removal.accountId, kind: ConnectorKind.OutlookCalendar },
        (account) => outlook.remove(account, removal.eventId)
      );
    }),
  ]);

export const linkEventOutlook = async (
  db: Database,
  request: { eventId: string; now: Date; userId: string }
): Promise<void> =>
  await linkCalendar(db, ConnectorKind.OutlookCalendar, request);
