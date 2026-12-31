import { emailSchema, guestNameSchema } from "@bmc/models/guest";
import { z } from "zod";

import { eventProcedure, inviteProcedure, syncsEventSheet } from "../index";
import { idSchema } from "../lib/id";
import {
  inviteGuest,
  listGuests,
  removeGuest,
} from "../services/guest.service";
import { listGuestAnswers } from "../services/guest-answer.service";

const eventIdInput = z.object({ eventId: idSchema("evt") });

export const guestController = {
  list: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) =>
        await listGuests(context.db, context.member.eventId)
    ),
  answers: eventProcedure
    .input(eventIdInput.extend({ guestId: idSchema("gst") }))
    .handler(
      async ({ context, input }) =>
        await listGuestAnswers(
          context.db,
          context.member.eventId,
          input.guestId
        )
    ),
  invite: inviteProcedure
    .use(syncsEventSheet)
    .input(
      eventIdInput.extend({
        // Guests invited by email alone give their name with their first choices.
        name: guestNameSchema.optional(),
        email: emailSchema,
      })
    )
    .handler(
      async ({ context, input }) =>
        await inviteGuest(context.db, {
          eventId: context.member.eventId,
          name: input.name ?? "",
          email: input.email,
          inviter: {
            memberId: context.member.id,
            name: context.session.user.name,
          },
          webUrl: context.webUrl,
        })
    ),
  remove: eventProcedure
    .use(syncsEventSheet)
    .input(eventIdInput.extend({ guestId: idSchema("gst") }))
    .handler(async ({ context, input }) => {
      await removeGuest(context.db, {
        eventId: context.member.eventId,
        guestId: input.guestId,
        replyTo: { email: context.member.email, id: context.member.id },
      });
    }),
};
