import { z } from "zod";

import { eventProcedure, organiserProcedure, syncsEventSheet } from "../index";
import { idSchema } from "../lib/id";
import { scheduleWaitingGuests } from "../services/guest-slot.service";
import { listMeetings } from "../services/meeting.service";
import {
  cancelMeeting,
  releaseGuest,
  sendMeetings,
} from "../services/meeting-status.service";

const MAX_SEND = 200;
const MAX_SCHEDULE = 200;

const eventIdInput = z.object({ eventId: idSchema("evt") });

const meetingInput = eventIdInput.extend({ meetingId: idSchema("mtg") });

export const meetingController = {
  list: organiserProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) =>
        await listMeetings(context.db, context.member.eventId)
    ),
  listMine: eventProcedure.input(eventIdInput).handler(
    async ({ context }) =>
      await listMeetings(context.db, context.member.eventId, {
        hostMemberId: context.member.id,
      })
  ),
  // Kept for the deployed web app, which still calls it; newer ones use scheduleGuests.
  scheduleAll: organiserProcedure
    .use(syncsEventSheet)
    .input(eventIdInput)
    .handler(
      async ({ context }) =>
        await scheduleWaitingGuests(context.db, {
          eventId: context.member.eventId,
          now: new Date(),
          replyToId: context.member.id,
          webUrl: context.webUrl,
        })
    ),
  scheduleGuests: organiserProcedure
    .use(syncsEventSheet)
    .input(
      eventIdInput.extend({
        guestIds: z.array(idSchema("gst")).min(1).max(MAX_SCHEDULE),
      })
    )
    .handler(
      async ({ context, input }) =>
        await scheduleWaitingGuests(context.db, {
          eventId: context.member.eventId,
          guestIds: input.guestIds,
          now: new Date(),
          replyToId: context.member.id,
          webUrl: context.webUrl,
        })
    ),
  send: organiserProcedure
    .use(syncsEventSheet)
    .input(
      eventIdInput.extend({
        meetingIds: z.array(idSchema("mtg")).min(1).max(MAX_SEND),
      })
    )
    .handler(
      async ({ context, input }) =>
        await sendMeetings(context.db, {
          eventId: context.member.eventId,
          meetingIds: input.meetingIds,
          sender: {
            userId: context.session.user.id,
            memberId: context.member.id,
          },
          now: new Date(),
          webUrl: context.webUrl,
        })
    ),
  cancel: organiserProcedure
    .use(syncsEventSheet)
    .input(meetingInput)
    .handler(
      async ({ context, input }) =>
        await cancelMeeting(context.db, {
          eventId: context.member.eventId,
          meetingId: input.meetingId,
          replyToId: context.member.id,
        })
    ),
  release: organiserProcedure
    .use(syncsEventSheet)
    .input(meetingInput.extend({ guestId: idSchema("gst") }))
    .handler(async ({ context, input }) => {
      await releaseGuest(context.db, {
        eventId: context.member.eventId,
        meetingId: input.meetingId,
        guestId: input.guestId,
        replyToId: context.member.id,
        webUrl: context.webUrl,
      });
    }),
};
