import { z } from "zod";

import { organiserProcedure, syncsEventSheet } from "../index";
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
  options: organiserProcedure
    .input(z.object({ eventId: idSchema("evt") }))
    .handler(
      async ({ context }) =>
        await listMeetingOptions(context.db, {
          eventId: context.member.eventId,
          now: new Date(),
        })
    ),
  times: organiserProcedure.input(meetingInput).handler(
    async ({ context, input }) =>
      await listAvailableStarts(context.db, {
        eventId: context.member.eventId,
        meetingId: input.meetingId,
        now: new Date(),
      })
  ),
  swapHost: organiserProcedure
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
          replyToId: context.member.id,
        })
    ),
  clearHost: organiserProcedure
    .use(syncsEventSheet)
    .input(meetingInput.extend({ memberId: idSchema("mbr") }))
    .handler(
      async ({ context, input }) =>
        await clearHost(context.db, {
          eventId: context.member.eventId,
          meetingId: input.meetingId,
          memberId: input.memberId,
          replyToId: context.member.id,
        })
    ),
  move: organiserProcedure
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
          replyToId: context.member.id,
          webUrl: context.webUrl,
        })
    ),
  reassign: organiserProcedure
    .use(syncsEventSheet)
    .input(meetingInput)
    .handler(
      async ({ context, input }) =>
        await reassignMeeting(context.db, {
          eventId: context.member.eventId,
          meetingId: input.meetingId,
          replyToId: context.member.id,
        })
    ),
};
