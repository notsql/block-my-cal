import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import { ConnectorKind } from "@bmc/models/connector";
import { JobKind } from "@bmc/models/job";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingFormat, MeetingStatus } from "@bmc/models/meeting";
import { z } from "zod";

import type { CalendarAccount } from "../lib/google-calendar";
import type { OutlookClient, OutlookMeeting } from "../lib/outlook-calendar";
import { OutlookAccessError } from "../lib/outlook-calendar";
import { findAccountOwner } from "./account.service";
import {
  enqueueConnectionSync,
  findOutlookConnection,
  hasWorkingCalendar,
  linkConnection,
  setAccountBroken,
} from "./connection.service";
import { findEvent } from "./event.service";
import { findOrganiserEmail } from "./event-member.service";
import { claimJobs, failJob, finishJob, MAX_ATTEMPTS } from "./job.service";
import {
  findOutlookEventId,
  listMeetings,
  setOutlookEvent,
} from "./meeting.service";
import { enqueueConfirmations } from "./meeting-status.service";
import { enqueueSheetSync } from "./sheet.service";

// Sent meetings on the organiser's Outlook calendar with a Teams link, kept in step through
// the job queue beside Google Calendar's, so an event can be on both.

const syncPayload = z.object({ eventId: z.string(), meetingId: z.string() });
const removalPayload = z.object({
  accountId: z.string(),
  outlookEventId: z.string(),
});

const toOutlookMeeting = (
  event: Event,
  found: MeetingView,
  outlookEventId: string | null
): OutlookMeeting => ({
  outlookEventId,
  transactionId: found.id,
  summary: `${event.name}: ${found.guests.map(({ name }) => name).join(", ")}`,
  description: "Arranged with notcal.",
  startsAt: found.startsAt,
  endsAt: found.endsAt,
  location: found.room?.name ?? null,
  online: found.format === MeetingFormat.Online,
  attendees: [
    ...new Set([
      ...found.hosts.map(({ email }) => email),
      ...found.guests.map(({ email }) => email),
    ]),
  ],
});

// Runs the work as the account's owner. Microsoft refusing access marks every event on that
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
    if (error instanceof OutlookAccessError) {
      await setAccountBroken(
        db,
        ConnectorKind.OutlookCalendar,
        accountId,
        new Date()
      );
    }

    throw error;
  }

  await setAccountBroken(db, ConnectorKind.OutlookCalendar, accountId, null);
};

// Microsoft refusing a meeting that never reached the calendar would leave its accepted
// guests unconfirmed, so they and the panel are emailed instead, unless Google still invites
// them. Only the refusal that breaks the link emails; retries while it stays broken do not.
const confirmByEmail = async (
  db: Database,
  event: Event,
  found: MeetingView
): Promise<void> => {
  const [replyTo, invited] = await Promise.all([
    findOrganiserEmail(db, event.id),
    hasWorkingCalendar(db, event.id, ConnectorKind.OutlookCalendar),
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

// Makes Outlook match the meeting as it is now. It goes on once a guest accepts, then
// follows every change; cancelled, it comes off.
const syncMeeting = async (
  db: Database,
  outlook: OutlookClient,
  { eventId, meetingId }: z.infer<typeof syncPayload>
): Promise<void> => {
  const [found, linked] = await Promise.all([
    findEvent(db, eventId),
    findOutlookConnection(db, eventId),
  ]);

  if (!(found && linked)) {
    return;
  }

  const { accountId } = linked;

  const [[current], onOutlook] = await Promise.all([
    listMeetings(db, eventId, { meetingIds: [meetingId] }),
    findOutlookEventId(db, meetingId),
  ]);

  if (current?.status !== MeetingStatus.Sent) {
    if (onOutlook === null) {
      return;
    }

    await asAccount(db, accountId, async (account) => {
      await outlook.remove(account, onOutlook);
      await setOutlookEvent(db, meetingId, {
        outlookEventId: null,
        teamsUrl: null,
      });
    });
    await enqueueSheetSync(db, eventId);
    return;
  }

  const accepted = current.guests.some(({ acceptedAt }) => acceptedAt);

  if (onOutlook === null && !accepted) {
    return;
  }

  try {
    await asAccount(db, accountId, async (account) => {
      const made = await outlook.upsert(
        account,
        toOutlookMeeting(found, current, onOutlook)
      );

      await setOutlookEvent(db, meetingId, made);
    });
  } catch (error) {
    if (
      error instanceof OutlookAccessError &&
      onOutlook === null &&
      linked.brokenAt === null
    ) {
      await confirmByEmail(db, found, current);
    }

    throw error;
  }

  // The sheet shows the Teams link, which Outlook only gives now.
  await enqueueSheetSync(db, eventId);
};

const runJob = async (
  db: Database,
  outlook: OutlookClient,
  claimed: { attempts: number; id: string; kind: JobKind; payload: unknown }
): Promise<void> => {
  const { attempts, id, kind, payload } = claimed;
  const sync = syncPayload.safeParse(payload);
  const removal = removalPayload.safeParse(payload);

  try {
    if (kind === JobKind.OutlookUpsert && sync.success) {
      await syncMeeting(db, outlook, sync.data);
    } else if (kind === JobKind.OutlookCancel && removal.success) {
      await asAccount(db, removal.data.accountId, (account) =>
        outlook.remove(account, removal.data.outlookEventId)
      );
    } else {
      await failJob(db, {
        id,
        attempts: MAX_ATTEMPTS,
        error: new Error(`[outlook] Job ${id} has no valid payload`),
      });
      return;
    }
  } catch (error) {
    await failJob(db, { id, attempts, error });
    return;
  }

  await finishJob(db, id);
};

// One job at a time, in the order queued, so a meeting's changes reach Outlook in order.
export const runOutlookJobs = async (
  db: Database,
  outlook: OutlookClient
): Promise<void> => {
  const claimed = await claimJobs(
    db,
    [JobKind.OutlookUpsert, JobKind.OutlookCancel],
    new Date()
  );

  for (const one of claimed) {
    // biome-ignore lint/performance/noAwaitInLoops: each job must reach Outlook before the next.
    await runJob(db, outlook, one);
  }
};

// Linking puts the event's sent meetings still to come on the calendar, so linking late,
// or again after Microsoft refused access, misses none.
export const linkEventOutlook = async (
  db: Database,
  request: { eventId: string; now: Date; userId: string }
): Promise<void> =>
  await db.transaction(async (tx) => {
    await linkConnection(tx, {
      eventId: request.eventId,
      kind: ConnectorKind.OutlookCalendar,
      userId: request.userId,
      settings: {},
    });
    const meetings = await listMeetings(tx, request.eventId, {
      status: MeetingStatus.Sent,
      endsAfter: request.now,
    });

    await enqueueConnectionSync(tx, ConnectorKind.OutlookCalendar, {
      eventId: request.eventId,
      meetingIds: meetings.map(({ id }) => id),
    });
  });
