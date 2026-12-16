import { emailSchema, guestNameSchema } from "@bmc/models/guest";
import { z } from "zod";

import { guestProcedure, publicProcedure } from "../index";
import { enforceLimit } from "../lib/rate-limit";
import {
  cancelBooking,
  changeChoices,
  getBookingWithEvent,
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
  getMine: guestProcedure
    .input(tokenInput)
    .handler(
      async ({ context }) =>
        await getBookingWithEvent(context.db, context.guest.id)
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
