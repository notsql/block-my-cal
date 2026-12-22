import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import { ConnectorKind } from "@bmc/models/connector";
import { JobKind } from "@bmc/models/job";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingFormat, MeetingStatus } from "@bmc/models/meeting";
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
  enqueueConnectionSync,
  findCalendarConnection,
  hasWorkingCalendar,
  linkConnection,
  setAccountBroken,
} from "./connection.service";
import { findEvent } from "./event.service";
import { findOrganiserEmail } from "./event-member.service";
import { claimJobs, failJob, finishJob, MAX_ATTEMPTS } from "./job.service";
import {
  findCalendarEventId,
  listMeetings,
  setCalendarEvent,
} from "./meeting.service";
import { enqueueConfirmations } from "./meeting-status.service";
import { enqueueSheetSync } from "./sheet.service";

// Sent meetings on the organiser's Google Calendar, kept in step through the job queue.

const syncPayload = z.object({ eventId: z.string(), meetingId: z.string() });
const removalPayload = z.object({
  accountId: z.string(),
  meetingId: z.string(),
});

const toCalendarMeeting = (
  event: Event,
  found: MeetingView,
  calendarEventId: string
): CalendarMeeting => ({
  calendarEventId,
  conferenceRequestId: found.id,
  summary: `${event.name}: ${found.guests.map(({ name }) => name).join(", ")}`,
  description: "Arranged with notcal.",
  startsAt: found.startsAt,
  endsAt: found.endsAt,
  timeZone: event.timeZone,
  location: found.room?.name ?? null,
  online: found.format === MeetingFormat.Online,
  attendees: [
    ...new Set([
      ...found.hosts.map(({ email }) => email),
      ...found.guests.map(({ email }) => email),
    ]),
  ],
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
// unconfirmed, so they and the panel are emailed instead, unless Outlook still invites them.
// Only the refusal that breaks the link emails; retries while it stays broken do not.
const confirmByEmail = async (
  db: Database,
  event: Event,
  found: MeetingView
): Promise<void> => {
  const [replyTo, invited] = await Promise.all([
    findOrganiserEmail(db, event.id),
    hasWorkingCalendar(db, event.id, ConnectorKind.GoogleCalendar),
  ]);

  if (!replyTo || invited) {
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
  { eventId, meetingId }: z.infer<typeof syncPayload>
): Promise<void> => {
  const [found, linked] = await Promise.all([
    findEvent(db, eventId),
    findCalendarConnection(db, eventId),
  ]);

  if (!(found && linked)) {
    return;
  }

  const { accountId } = linked;

  const [[current], onCalendar] = await Promise.all([
    listMeetings(db, eventId, { meetingIds: [meetingId] }),
    findCalendarEventId(db, meetingId),
  ]);

  if (current?.status !== MeetingStatus.Sent) {
    if (onCalendar === null) {
      return;
    }

    await asAccount(db, accountId, async (account) => {
      await calendar.remove(account, onCalendar);
      await setCalendarEvent(db, meetingId, {
        calendarEventId: null,
        meetUrl: null,
      });
    });
    await enqueueSheetSync(db, eventId);
    return;
  }

  const accepted = current.guests.some(({ acceptedAt }) => acceptedAt);

  if (onCalendar === null && !accepted) {
    return;
  }

  const calendarEventId = onCalendar ?? calendarEventIdFor(meetingId);

  try {
    await asAccount(db, accountId, async (account) => {
      const { meetUrl } = await calendar.upsert(
        account,
        toCalendarMeeting(found, current, calendarEventId)
      );

      await setCalendarEvent(db, meetingId, { calendarEventId, meetUrl });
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

  // The sheet shows the Meet link, which Google only gives now.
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

    await enqueueConnectionSync(tx, ConnectorKind.GoogleCalendar, {
      eventId: request.eventId,
      meetingIds: meetings.map(({ id }) => id),
    });
  });
