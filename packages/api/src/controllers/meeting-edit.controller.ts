import { z } from "zod";

import { eventProcedure, syncsEventSheet } from "../index";
import { idSchema } from "../lib/id";
import {
  clearHost,
  listAvailableStarts,
  listMeetingOptions,
  moveMeeting,
  reassignMeeting,
  swapHost,
} from "../services/meeting-edit.service";

const meetingInput = z.object({
  eventId: idSchema("evt"),
  meetingId: idSchema("mtg"),
});

export const meetingEditController = {
  options: eventProcedure.input(z.object({ eventId: idSchema("evt") })).handler(
    async ({ context }) =>
      await listMeetingOptions(context.db, {
        eventId: context.member.eventId,
        now: new Date(),
      })
  ),
  times: eventProcedure
    .use(syncsEventSheet)
    .input(meetingInput)
    .handler(
      async ({ context, input }) =>
        await listAvailableStarts(context.db, {
          eventId: context.member.eventId,
          meetingId: input.meetingId,
          now: new Date(),
        })
    ),
  swapHost: eventProcedure
    .use(syncsEventSheet)
    .input(
      meetingInput.extend({
        // Left out to fill an empty seat.
        fromMemberId: idSchema("mbr").optional(),
        toMemberId: idSchema("mbr"),
      })
    )
    .handler(
      async ({ context, input }) =>
        await swapHost(context.db, {
          eventId: context.member.eventId,
          meetingId: input.meetingId,
          fromMemberId: input.fromMemberId,
          toMemberId: input.toMemberId,
          replyTo: context.member.email,
        })
    ),
  clearHost: eventProcedure
    .use(syncsEventSheet)
    .input(meetingInput.extend({ memberId: idSchema("mbr") }))
    .handler(
      async ({ context, input }) =>
        await clearHost(context.db, {
          eventId: context.member.eventId,
          meetingId: input.meetingId,
          memberId: input.memberId,
          replyTo: context.member.email,
        })
    ),
  move: eventProcedure
    .use(syncsEventSheet)
    .input(
      meetingInput.extend({
        startsAt: z.date(),
        roomId: idSchema("room").nullable(),
      })
    )
    .handler(
      async ({ context, input }) =>
        await moveMeeting(context.db, {
          eventId: context.member.eventId,
          meetingId: input.meetingId,
          startsAt: input.startsAt,
          roomId: input.roomId,
          replyTo: context.member.email,
          webUrl: context.webUrl,
        })
    ),
  reassign: eventProcedure
    .use(syncsEventSheet)
    .input(meetingInput)
    .handler(
      async ({ context, input }) =>
        await reassignMeeting(context.db, {
          eventId: context.member.eventId,
          meetingId: input.meetingId,
          replyTo: context.member.email,
        })
    ),
};
