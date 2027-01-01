import {
  draftNameSchema,
  emailSchema,
  guestNameSchema,
} from "@bmc/models/guest";
import { z } from "zod";

import type { Context } from "../context";
import { guestProcedure, publicProcedure, syncsGuestSheet } from "../index";
import { idSchema } from "../lib/id";
import { enforceLimit } from "../lib/rate-limit";
import {
  cancelBooking,
  changeAnswers,
  changeChoices,
  getBookingByToken,
  submitBooking,
} from "../services/guest-booking.service";
import { saveDraft, verifyCodeForDraft } from "../services/guest-draft.service";
import { sendEmailCode } from "../services/guest-email-code.service";
import { acceptMeeting } from "../services/meeting-status.service";
import { teamIdsSchema } from "./guest-slot.controller";

const MAX_SLOT_CHOICES = 200;
// In all. Every view of the guest lists the old starts inside their times, so what they cover
// has to be bounded as well as how many there are.
const MAX_DAYS_CHOSEN = 366;
const MS_PER_DAY = 86_400_000;

// Room for spaces around the longest answer, and for one a little too long to be refused with
// its question's name.
const MAX_RAW_TEXT = 20_000;
const MAX_RAW_PICKS = 200;
const MAX_ANSWERS = 10_000;
const MAX_CODE = 100;
const MAX_PROOF = 200;

// Only bounds what is sent: the answers are checked against the form, under the event's lock.
const answersSchema = z
  .array(
    z.object({
      itemId: idSchema("itm"),
      value: z.union([
        z.string().max(MAX_RAW_TEXT),
        z.array(z.string().max(MAX_RAW_TEXT)).max(MAX_RAW_PICKS),
        z.boolean(),
      ]),
    })
  )
  .max(MAX_ANSWERS);

// An older web app sends only the starts.
const timesShape = {
  slotStarts: z.array(z.date()).max(MAX_SLOT_CHOICES).optional(),
  times: z
    .array(
      z
        .object({ startsAt: z.date(), endsAt: z.date() })
        .refine(
          ({ endsAt, startsAt }) => endsAt > startsAt,
          "End each time after it starts"
        )
    )
    .max(MAX_SLOT_CHOICES)
    .refine(
      (times) =>
        times.reduce(
          (total, { endsAt, startsAt }) =>
            total + endsAt.getTime() - startsAt.getTime(),
          0
        ) <=
        MAX_DAYS_CHOSEN * MS_PER_DAY,
      "Choose less time"
    )
    .optional(),
};

const choicesShape = {
  answers: answersSchema.optional(),
  teamIds: teamIdsSchema,
  ...timesShape,
};

const hasTimes = ({
  slotStarts = [],
  times = [],
}: {
  slotStarts?: unknown[];
  times?: unknown[];
}): boolean => slotStarts.length > 0 || times.length > 0;

const NO_TIMES = { message: "Choose at least one time", path: ["times"] };
const MODULE = "guestBooking";

const tokenInput = z.object({ token: z.string().min(1) });

const emailInput = z.object({ slug: z.string().min(1), email: emailSchema });

// `prefix` gives a step its own allowance, so that codes do not use up a booking's.
const limitSubmits = async (
  { clientIp, submitLimits }: Context,
  { email, slug }: { email: string; slug: string },
  prefix = ""
): Promise<void> => {
  if (clientIp !== null) {
    await enforceLimit(submitLimits.byIp, `${prefix}${clientIp}`, MODULE);
  }

  await enforceLimit(submitLimits.byEmail, `${prefix}${slug}:${email}`, MODULE);
};

export const guestBookingController = {
  sendCode: publicProcedure
    .input(emailInput)
    .handler(async ({ context, input }) => {
      await limitSubmits(context, input, "code:");

      await sendEmailCode(context.db, { ...input, now: new Date() });
    }),
  verifyCode: publicProcedure
    .input(emailInput.extend({ code: z.string().trim().min(1).max(MAX_CODE) }))
    .handler(async ({ context, input }) => {
      await limitSubmits(context, input, "verify:");

      return await verifyCodeForDraft(context.db, {
        ...input,
        now: new Date(),
      });
    }),
  saveDraft: publicProcedure
    .input(
      emailInput.extend({
        proof: z.string().max(MAX_PROOF),
        name: draftNameSchema,
        answers: answersSchema,
        teamIds: teamIdsSchema,
        ...timesShape,
      })
    )
    .handler(async ({ context, input }) => {
      await limitSubmits(context, input, "draft:");

      await saveDraft(context.db, { ...input, now: new Date() });
    }),
  submit: publicProcedure
    .input(
      emailInput
        .extend({
          name: guestNameSchema,
          proof: z.string().max(MAX_PROOF).optional(),
          ...choicesShape,
        })
        .refine(hasTimes, NO_TIMES)
    )
    .handler(async ({ context, input }) => {
      await limitSubmits(context, input);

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
      tokenInput
        .extend({ ...choicesShape, name: guestNameSchema.optional() })
        .refine(hasTimes, NO_TIMES)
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
          times: input.times,
          answers: input.answers,
          now: new Date(),
          webUrl: context.webUrl,
        })
    ),
  changeAnswers: guestProcedure
    .use(syncsGuestSheet)
    .input(tokenInput.extend({ answers: answersSchema }))
    .handler(
      async ({ context, input }) =>
        await changeAnswers(context.db, {
          eventId: context.guest.eventId,
          guestId: context.guest.id,
          answers: input.answers,
          now: new Date(),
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
