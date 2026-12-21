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

const eventIdInput = z.object({ eventId: idSchema("evt") });

const meetingInput = eventIdInput.extend({ meetingId: idSchema("mtg") });

export const meetingController = {
  list: eventProcedure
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
  scheduleAll: organiserProcedure
    .use(syncsEventSheet)
    .input(eventIdInput)
    .handler(
      async ({ context }) =>
        await scheduleWaitingGuests(context.db, {
          eventId: context.member.eventId,
          now: new Date(),
          replyTo: context.member.email,
          webUrl: context.webUrl,
        })
    ),
  send: eventProcedure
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
            email: context.member.email,
          },
          now: new Date(),
          webUrl: context.webUrl,
        })
    ),
  cancel: eventProcedure
    .use(syncsEventSheet)
    .input(meetingInput)
    .handler(
      async ({ context, input }) =>
        await cancelMeeting(context.db, {
          eventId: context.member.eventId,
          meetingId: input.meetingId,
          replyTo: context.member.email,
        })
    ),
  release: eventProcedure
    .use(syncsEventSheet)
    .input(meetingInput.extend({ guestId: idSchema("gst") }))
    .handler(async ({ context, input }) => {
      await releaseGuest(context.db, {
        eventId: context.member.eventId,
        meetingId: input.meetingId,
        guestId: input.guestId,
        replyTo: context.member.email,
        webUrl: context.webUrl,
      });
    }),
};
