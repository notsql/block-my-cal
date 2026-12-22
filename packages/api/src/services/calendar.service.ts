import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import { ConnectorKind } from "@bmc/models/connector";
import { JobKind } from "@bmc/models/job";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingStatus } from "@bmc/models/meeting";
import { z } from "zod";

import type {
  CalendarAccount,
  CalendarClient,
  CalendarMeeting,
} from "../lib/google-calendar";
import {
  CalendarAccessError,
  calendarEventIdFor,
} from "../lib/google-calendar";
import { findAccountOwner } from "./account.service";
import {
  calendarsOf,
  enqueueCalendarSync,
  findCalendarConnection,
  linkConnection,
  listConnectionLinks,
  releaseCalendars,
  setAccountBroken,
} from "./connection.service";
import { findEvent } from "./event.service";
import { findOrganiserEmail } from "./event-member.service";
import { claimJobs, failJob, finishJob, MAX_ATTEMPTS } from "./job.service";
import {
  findMeetingLinks,
  listMeetings,
  setCalendarEvent,
  setMeetingLinks,
} from "./meeting.service";
import { enqueueConfirmations } from "./meeting-status.service";
import { enqueueSheetSync } from "./sheet.service";
import type { CalendarPlan } from "./video.service";
import { planCalendar } from "./video.service";

// Sent meetings on the organiser's Google Calendar, kept in step through the job queue.

const syncPayload = z.object({
  alone: z.boolean().default(false),
  eventId: z.string(),
  meetingId: z.string(),
});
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

// Runs the work as the account's owner. Google refusing access marks every event on that
// calendar, so organisers see it needs reconnecting; any success clears the mark.
const asAccount = async (
  db: Database,
  accountId: string,
  work: (account: CalendarAccount) => Promise<void>
): Promise<void> => {
  const owner = await findAccountOwner(db, accountId);

  if (!owner) {
    return;
  }

  try {
    await work({ id: accountId, userId: owner.userId });
  } catch (error) {
    if (error instanceof CalendarAccessError) {
      await setAccountBroken(
        db,
        ConnectorKind.GoogleCalendar,
        accountId,
        new Date()
      );
    }

    throw error;
  }

  await setAccountBroken(db, ConnectorKind.GoogleCalendar, accountId, null);
};

// Google refusing a meeting that never reached the calendar would leave its accepted guests
// unconfirmed, so they and the panel are emailed instead, unless Outlook does the inviting.
// Only the refusal that breaks the link emails; retries while it stays broken do not.
const confirmByEmail = async (
  db: Database,
  event: Event,
  found: MeetingView
): Promise<void> => {
  const [replyTo, links] = await Promise.all([
    findOrganiserEmail(db, event.id),
    listConnectionLinks(db, event.id),
  ]);
  const [inviting] = calendarsOf(links);

  if (!replyTo || inviting?.kind !== ConnectorKind.GoogleCalendar) {
    return;
  }

  await enqueueConfirmations(db, {
    event,
    found,
    replyTo,
    to: [
      ...found.guests
        .filter(({ acceptedAt }) => acceptedAt)
        .map(({ email }) => email),
      ...found.hosts.map(({ email }) => email),
    ],
  });
};

// Makes the calendar match the meeting as it is now. It goes on once a guest accepts, then
// follows every change; cancelled, it comes off.
const syncMeeting = async (
  db: Database,
  calendar: CalendarClient,
  request: z.infer<typeof syncPayload>
): Promise<void> => {
  const { eventId, meetingId } = request;
  const [found, linked] = await Promise.all([
    findEvent(db, eventId),
    findCalendarConnection(db, eventId),
  ]);

  if (!(found && linked)) {
    return;
  }

  const { accountId } = linked;

  const [[current], links, connections] = await Promise.all([
    listMeetings(db, eventId, { meetingIds: [meetingId] }),
    findMeetingLinks(db, meetingId),
    listConnectionLinks(db, eventId),
  ]);
  const onCalendar = links.calendarEvents[ConnectorKind.GoogleCalendar] ?? null;

  if (current?.status !== MeetingStatus.Sent) {
    if (onCalendar === null) {
      return;
    }

    await asAccount(db, accountId, async (account) => {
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

  const accepted = current.guests.some(({ acceptedAt }) => acceptedAt);

  if (onCalendar === null && !accepted) {
    return;
  }

  const onGoogle = onCalendar ?? calendarEventIdFor(meetingId);
  const plan = planCalendar(ConnectorKind.GoogleCalendar, {
    alone: request.alone,
    connections,
    event: found,
    found: current,
    links,
  });

  // Making the call, or giving up on it, queues this again.
  if (plan.waits) {
    return;
  }

  let callChanged = false;

  try {
    await asAccount(db, accountId, async (account) => {
      const made = await calendar.upsert(
        account,
        toCalendarMeeting(found, current, { eventId: onGoogle, plan })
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
      await confirmByEmail(db, found, current);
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

const runJob = async (
  db: Database,
  calendar: CalendarClient,
  claimed: { attempts: number; id: string; kind: JobKind; payload: unknown }
): Promise<void> => {
  const { attempts, id, kind, payload } = claimed;
  const sync = syncPayload.safeParse(payload);
  const removal = removalPayload.safeParse(payload);

  try {
    if (kind === JobKind.CalendarUpsert && sync.success) {
      await syncMeeting(db, calendar, sync.data);
    } else if (kind === JobKind.CalendarCancel && removal.success) {
      await asAccount(db, removal.data.accountId, (account) =>
        calendar.remove(account, calendarEventIdFor(removal.data.meetingId))
      );
    } else {
      await failJob(db, {
        id,
        attempts: MAX_ATTEMPTS,
        error: new Error(`[calendar] Job ${id} has no valid payload`),
      });
      return;
    }
  } catch (error) {
    await failJob(db, { id, attempts, error });
    return;
  }

  await finishJob(db, id);
};

// One job at a time, in the order queued, so a meeting's changes reach Google in order.
export const runCalendarJobs = async (
  db: Database,
  calendar: CalendarClient
): Promise<void> => {
  const claimed = await claimJobs(
    db,
    [JobKind.CalendarUpsert, JobKind.CalendarCancel],
    new Date()
  );

  for (const one of claimed) {
    // biome-ignore lint/performance/noAwaitInLoops: each job must reach Google before the next.
    await runJob(db, calendar, one);
  }
};

// Linking puts the event's sent meetings still to come on the calendar, so linking late,
// or again after Google refused access, misses none.
export const linkEventCalendar = async (
  db: Database,
  request: { eventId: string; now: Date; userId: string }
): Promise<void> =>
  await db.transaction(async (tx) => {
    await linkConnection(tx, {
      eventId: request.eventId,
      kind: ConnectorKind.GoogleCalendar,
      userId: request.userId,
      settings: {},
    });
    const meetings = await listMeetings(tx, request.eventId, {
      status: MeetingStatus.Sent,
      endsAfter: request.now,
    });

    await enqueueCalendarSync(
      tx,
      request.eventId,
      meetings.map(({ id }) => id),
      [ConnectorKind.GoogleCalendar]
    );
  });
