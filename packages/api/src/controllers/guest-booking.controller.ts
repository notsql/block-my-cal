import { z } from "zod";

import { guestProcedure, publicProcedure } from "../index";
import { moduleError } from "../lib/errors";
import {
  cancelBooking,
  changeChoices,
  getBooking,
  submitBooking,
} from "../services/guest-booking.service";
import { acceptMeeting } from "../services/meeting-status.service";
import { emailSchema, nameSchema } from "./guest.controller";
import { teamIdsSchema } from "./guest-slot.controller";

const MAX_SLOT_CHOICES = 200;

const choicesShape = {
  teamIds: teamIdsSchema,
  slotStarts: z.array(z.date()).min(1).max(MAX_SLOT_CHOICES),
};
const tokenInput = z.object({ token: z.string().min(1) });

const tooManyRequests = () =>
  moduleError(
    "guestBooking",
    "TOO_MANY_REQUESTS",
    "Too many bookings; try again later"
  );

export const guestBookingController = {
  submit: publicProcedure
    .input(
      z.object({
        slug: z.string().min(1),
        name: nameSchema,
        email: emailSchema,
        ...choicesShape,
      })
    )
    .handler(async ({ context, input }) => {
      const { byEmail, byIp } = context.submitLimits;

      if (context.clientIp !== null) {
        const { success } = await byIp.limit({ key: context.clientIp });

        if (!success) {
          throw tooManyRequests();
        }
      }

      const { success } = await byEmail.limit({
        key: `${input.slug}:${input.email}`,
      });

      if (!success) {
        throw tooManyRequests();
      }

      return await submitBooking(context.db, {
        ...input,
        now: new Date(),
        webUrl: context.webUrl,
      });
    }),
  getMine: guestProcedure
    .input(tokenInput)
    .handler(
      async ({ context }) => await getBooking(context.db, context.guest.id)
    ),
  changeSlots: guestProcedure.input(tokenInput.extend(choicesShape)).handler(
    async ({ context, input }) =>
      await changeChoices(context.db, {
        eventId: context.guest.eventId,
        guestId: context.guest.id,
        token: input.token,
        teamIds: input.teamIds,
        slotStarts: input.slotStarts,
        now: new Date(),
        webUrl: context.webUrl,
      })
  ),
  cancel: guestProcedure
    .input(tokenInput)
    .handler(
      async ({ context }) => await cancelBooking(context.db, context.guest.id)
    ),
  accept: guestProcedure.input(tokenInput).handler(
    async ({ context }) =>
      await acceptMeeting(context.db, {
        guestId: context.guest.id,
        now: new Date(),
      })
  ),
};
