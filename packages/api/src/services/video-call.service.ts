import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import { ConnectorKind } from "@bmc/models/connector";
import { JobKind } from "@bmc/models/job";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingFormat, MeetingStatus } from "@bmc/models/meeting";
import { z } from "zod";

import { createGoogleMeet } from "../lib/google-meet";
import { createMicrosoftTeams } from "../lib/microsoft-teams";
import type { VideoCallClient, VideoCallConfig } from "../lib/video-call";
import { VideoAccessError } from "../lib/video-call";
import { findAccountOwner } from "./account.service";
import type { ConnectionLink } from "./connection.service";
import {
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
  setMeetingLinks,
} from "./meeting.service";
import { enqueueConfirmations } from "./meeting-status.service";
import { enqueueSheetSync } from "./sheet.service";
import type { VideoKind } from "./video.service";
import { videoKindFor } from "./video.service";

// Makes each accepted online meeting's call on the event's connected service, through the job
// queue. Whatever shows the link, a calendar or the confirmation email, waits for it.

const payloadSchema = z.object({
  // Who to email once the call is made or given up on, when no calendar invites them.
  confirm: z.array(z.string()).default([]),
  eventId: z.string(),
  meetingId: z.string(),
});
type Payload = z.infer<typeof payloadSchema>;

type VideoCallClients = Record<VideoKind, VideoCallClient>;

export const createVideoCallClients = (
  config: VideoCallConfig
): VideoCallClients => ({
  [ConnectorKind.GoogleMeet]: createGoogleMeet(config),
  [ConnectorKind.MicrosoftTeams]: createMicrosoftTeams(config),
});

const makeCall = async (
  db: Database,
  client: VideoCallClient,
  wanted: {
    event: Event;
    found: MeetingView;
    kind: VideoKind;
    accountId: string;
  }
): Promise<boolean> => {
  const { accountId, event, found, kind } = wanted;
  const owner = await findAccountOwner(db, accountId);

  if (!owner) {
    return false;
  }

  try {
    const meetUrl = await client.create(
      { id: accountId, userId: owner.userId },
      {
        subject: `${event.name}: ${found.guests.map(({ name }) => name).join(", ")}`,
        startsAt: found.startsAt,
        endsAt: found.endsAt,
      }
    );
    await setMeetingLinks(db, found.id, {
      meetUrl,
      videoProvider: event.video,
    });
  } catch (error) {
    if (error instanceof VideoAccessError) {
      await setAccountBroken(db, kind, accountId, new Date());
    }

    throw error;
  }

  await setAccountBroken(db, kind, accountId, null);

  return true;
};

interface CallState {
  connection: ConnectionLink | undefined;
  event: Event;
  found: MeetingView;
  kind: VideoKind | undefined;
  wantsCall: boolean;
}

const readState = async (
  db: Database,
  { eventId, meetingId }: Payload
): Promise<CallState | undefined> => {
  const [event, [found], links, connections] = await Promise.all([
    findEvent(db, eventId),
    listMeetings(db, eventId, { meetingIds: [meetingId] }),
    findMeetingLinks(db, meetingId),
    listConnectionLinks(db, eventId),
  ]);

  if (!event || found?.status !== MeetingStatus.Sent) {
    return;
  }

  const kind = videoKindFor(event.video);

  return {
    connection: connections.find((link) => link.kind === kind),
    event,
    found,
    kind,
    wantsCall:
      links.meetUrl === null &&
      found.format === MeetingFormat.Online &&
      found.guests.some(({ acceptedAt }) => acceptedAt),
  };
};

const confirm = async (
  db: Database,
  { event, found }: CallState,
  to: string[]
): Promise<void> => {
  if (to.length === 0) {
    return;
  }

  const replyTo = await findOrganiserEmail(db, event.id);

  if (replyTo) {
    await enqueueConfirmations(db, { event, found, replyTo, to });
  }
};

const runJob = async (
  db: Database,
  clients: VideoCallClients,
  claimed: { attempts: number; id: string; payload: unknown }
): Promise<void> => {
  const { attempts, id, payload } = claimed;
  const parsed = payloadSchema.safeParse(payload);

  if (!parsed.success) {
    await failJob(db, {
      id,
      attempts: MAX_ATTEMPTS,
      error: new Error(`[video] Job ${id} has no valid payload`),
    });
    return;
  }

  const request = parsed.data;
  const state = await readState(db, request);

  if (!state) {
    await finishJob(db, id);
    return;
  }

  const { connection, kind, wantsCall } = state;

  try {
    const made =
      wantsCall &&
      kind !== undefined &&
      connection !== undefined &&
      (await makeCall(db, clients[kind], {
        ...state,
        accountId: connection.accountId,
        kind,
      }));

    if (made) {
      await releaseCalendars(db, request);
      await enqueueSheetSync(db, request.eventId);
    }

    await confirm(db, state, request.confirm);
  } catch (error) {
    // Lost access comes back only by reconnecting, which queues these meetings again.
    const refused = error instanceof VideoAccessError;
    const gaveUp = refused || attempts >= MAX_ATTEMPTS;

    if (gaveUp && connection?.brokenAt === null) {
      await releaseCalendars(db, { ...request, force: !refused });
    }

    if (gaveUp) {
      await confirm(db, state, request.confirm);
    }

    await failJob(db, {
      id,
      attempts: gaveUp ? MAX_ATTEMPTS : attempts,
      error,
    });
    return;
  }

  await finishJob(db, id);
};

export const runVideoJobs = async (
  db: Database,
  clients: VideoCallClients
): Promise<void> => {
  const claimed = await claimJobs(db, [JobKind.VideoCreate], new Date());

  for (const one of claimed) {
    // biome-ignore lint/performance/noAwaitInLoops: two jobs for one meeting must not both make a call.
    await runJob(db, clients, one);
  }
};
