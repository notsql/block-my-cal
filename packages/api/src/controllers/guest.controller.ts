import { z } from "zod";

import { eventProcedure, inviteProcedure } from "../index";
import { idSchema } from "../lib/id";
import {
  inviteGuest,
  listGuests,
  removeGuest,
} from "../services/guest.service";

const MAX_NAME_LENGTH = 200;

export const nameSchema = z.string().trim().min(1).max(MAX_NAME_LENGTH);
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

const eventIdInput = z.object({ eventId: idSchema("evt") });

export const guestController = {
  list: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) =>
        await listGuests(context.db, context.member.eventId)
    ),
  invite: inviteProcedure
    .input(eventIdInput.extend({ name: nameSchema, email: emailSchema }))
    .handler(
      async ({ context, input }) =>
        await inviteGuest(context.db, {
          eventId: context.member.eventId,
          name: input.name,
          email: input.email,
          inviter: context.session.user,
          webUrl: context.webUrl,
        })
    ),
  remove: eventProcedure
    .input(eventIdInput.extend({ guestId: idSchema("gst") }))
    .handler(async ({ context, input }) => {
      await removeGuest(context.db, {
        eventId: context.member.eventId,
        guestId: input.guestId,
        replyTo: context.member.email,
      });
    }),
};
