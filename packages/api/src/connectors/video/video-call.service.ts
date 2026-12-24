import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import { ConnectorKind } from "@bmc/models/connector";
import { JobKind } from "@bmc/models/job";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingFormat, MeetingStatus } from "@bmc/models/meeting";
import { z } from "zod";

import type { ConnectionLink } from "../../services/connection.service";
import {
  enqueueSheetSync,
  listConnectionLinks,
  releaseCalendars,
} from "../../services/connection.service";
import { findEvent } from "../../services/event.service";
import { findOrganiserId } from "../../services/event-member.service";
import type { Recipient } from "../../services/job.service";
import {
  claimJobs,
  failJob,
  finishJob,
  MAX_ATTEMPTS,
  recipientSchema,
} from "../../services/job.service";
import {
  findMeetingLinks,
  listMeetings,
  setMeetingLinks,
} from "../../services/meeting.service";
import { enqueueConfirmations } from "../../services/meeting-status.service";
import type { ClientConfig } from "../shared/access";
import { runAsAccount } from "../shared/run-as-account";
import type { VideoCallClient } from "./client";
import { VideoAccessError } from "./client";
import { createGoogleMeet } from "./google-meet";
import { createMicrosoftTeams } from "./microsoft-teams";
import type { VideoKind } from "./video.service";
import { videoKindFor } from "./video.service";

// Makes each accepted online meeting's call on the event's connected service, through the job
// queue. Whatever shows the link, a calendar or the confirmation email, waits for it.

const payloadSchema = z.object({
  // Who to email once the call is made or given up on, when no calendar invites them.
  // Jobs queued before people were named by ID hold addresses.
  confirm: z.array(z.union([recipientSchema, z.string()])).default([]),
  eventId: z.string(),
  meetingId: z.string(),
});
type Payload = z.infer<typeof payloadSchema>;

export type VideoCallClients = Record<VideoKind, VideoCallClient>;

export const createVideoCallClients = (
  config: ClientConfig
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

  return await runAsAccount(db, { accountId, kind }, async (account) => {
    const meetUrl = await client.create(account, {
      subject: `${event.name}: ${found.guests.map(({ name }) => name).join(", ")}`,
      startsAt: found.startsAt,
      endsAt: found.endsAt,
    });
    await setMeetingLinks(db, found.id, {
      meetUrl,
      videoProvider: event.video,
    });
  });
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

// An address stands for whoever on the meeting has it, and for nobody once they are off it.
const recipientsOf = (
  { guests, hosts }: MeetingView,
  confirmed: Payload["confirm"]
): Recipient[] => {
  const named = confirmed.filter((who) => typeof who !== "string");
  const isAddressed = ({ email }: { email: string }) =>
    confirmed.includes(email);

  return [
    ...named,
    ...guests.filter(isAddressed).map(({ id }) => ({ guestId: id })),
    ...hosts.filter(isAddressed).map(({ memberId }) => ({ memberId })),
  ];
};

const confirm = async (
  db: Database,
  { event, found }: CallState,
  confirmed: Payload["confirm"]
): Promise<void> => {
  const to = recipientsOf(found, confirmed);

  if (to.length === 0) {
    return;
  }

  const replyToId = await findOrganiserId(db, event.id);

  if (replyToId) {
    await enqueueConfirmations(db, { event, found, replyToId, to });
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

    // The service was unlinked with its login, so calendars waiting for the call go ahead.
    if (wantsCall && kind !== undefined && !made) {
      await releaseCalendars(db, request);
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
): Promise<number> => {
  const claimed = await claimJobs(db, [JobKind.VideoCreate], new Date());

  for (const one of claimed) {
    // biome-ignore lint/performance/noAwaitInLoops: two jobs for one meeting must not both make a call.
    await runJob(db, clients, one);
  }

  return claimed.length;
};
