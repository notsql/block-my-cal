import { z } from "zod";

import { eventProcedure } from "../index";
import { idSchema } from "../lib/id";
import {
  moveMeeting,
  reassignMeeting,
  swapHost,
} from "../services/meeting-edit.service";

const meetingInput = z.object({
  eventId: idSchema("evt"),
  meetingId: idSchema("mtg"),
});

export const meetingEditController = {
  swapHost: eventProcedure
    .input(
      meetingInput.extend({
        fromMemberId: idSchema("mbr"),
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
  move: eventProcedure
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
  reassign: eventProcedure.input(meetingInput).handler(
    async ({ context, input }) =>
      await reassignMeeting(context.db, {
        eventId: context.member.eventId,
        meetingId: input.meetingId,
        replyTo: context.member.email,
      })
  ),
};
