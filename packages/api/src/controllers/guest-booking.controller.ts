import { emailSchema, guestNameSchema } from "@bmc/models/guest";
import { z } from "zod";

import { guestProcedure, publicProcedure, syncsGuestSheet } from "../index";
import { enforceLimit } from "../lib/rate-limit";
import {
  cancelBooking,
  changeChoices,
  getBookingByToken,
  submitBooking,
} from "../services/guest-booking.service";
import { acceptMeeting } from "../services/meeting-status.service";
import { teamIdsSchema } from "./guest-slot.controller";

const MAX_SLOT_CHOICES = 200;

const choicesShape = {
  teamIds: teamIdsSchema,
  slotStarts: z.array(z.date()).min(1).max(MAX_SLOT_CHOICES),
};
const MODULE = "guestBooking";

const tokenInput = z.object({ token: z.string().min(1) });

export const guestBookingController = {
  submit: publicProcedure
    .input(
      z.object({
        slug: z.string().min(1),
        name: guestNameSchema,
        email: emailSchema,
        ...choicesShape,
      })
    )
    .handler(async ({ context, input }) => {
      const { byEmail, byIp } = context.submitLimits;

      if (context.clientIp !== null) {
        await enforceLimit(byIp, context.clientIp, MODULE);
      }

      await enforceLimit(byEmail, `${input.slug}:${input.email}`, MODULE);

      return await submitBooking(context.db, {
        ...input,
        now: new Date(),
        webUrl: context.webUrl,
      });
    }),
  // Not a guestProcedure: the booking is read by its token in one query, which refuses an
  // unknown link itself, rather than after a separate lookup of the guest.
  getMine: publicProcedure
    .input(tokenInput)
    .handler(
      async ({ context, input }) =>
        await getBookingByToken(context.db, input.token)
    ),
  changeSlots: guestProcedure
    .use(syncsGuestSheet)
    .input(
      tokenInput.extend({ ...choicesShape, name: guestNameSchema.optional() })
    )
    .handler(
      async ({ context, input }) =>
        await changeChoices(context.db, {
          eventId: context.guest.eventId,
          guestId: context.guest.id,
          name: input.name,
          token: input.token,
          teamIds: input.teamIds,
          slotStarts: input.slotStarts,
          now: new Date(),
          webUrl: context.webUrl,
        })
    ),
  cancel: guestProcedure
    .use(syncsGuestSheet)
    .input(tokenInput)
    .handler(
      async ({ context }) => await cancelBooking(context.db, context.guest.id)
    ),
  accept: guestProcedure
    .use(syncsGuestSheet)
    .input(tokenInput)
    .handler(
      async ({ context }) =>
        await acceptMeeting(context.db, {
          guestId: context.guest.id,
          now: new Date(),
        })
    ),
};
