import { z } from "zod";

import type { Context } from "../context";
import { publicProcedure } from "../index";
import { idSchema } from "../lib/id";
import { enforceLimit } from "../lib/rate-limit";
import {
  listOfferedTimes,
  listOpenSlots,
  listSlots,
} from "../services/guest-slot.service";

const MAX_TEAMS = 50;

// No teams is the All team.
export const teamIdsSchema = z.array(idSchema("team")).max(MAX_TEAMS);

const slotsInput = z.object({
  slug: z.string().min(1),
  teamIds: teamIdsSchema,
  // From a guest's own link, which may still see the times after the deadline.
  token: z.string().optional(),
});

const limitByIp = async ({
  clientIp,
  slotLimits,
}: Pick<Context, "clientIp" | "slotLimits">): Promise<void> => {
  if (clientIp !== null) {
    await enforceLimit(slotLimits.byIp, clientIp, "guestSlot");
  }
};

export const guestSlotController = {
  // The times to choose ranges from: when somebody is free or, if nobody is, when it is open.
  listTimes: publicProcedure
    .input(slotsInput)
    .handler(async ({ context, input }) => {
      await limitByIp(context);

      return await listOfferedTimes(context.db, { ...input, now: new Date() });
    }),
  // For the web app from before times were ranges, as is listOpen.
  list: publicProcedure
    .input(slotsInput)
    .handler(async ({ context, input }) => {
      await limitByIp(context);

      return await listSlots(context.db, { ...input, now: new Date() });
    }),
  // The times to pick from while nobody is free: apart from `list`, whose times are free.
  listOpen: publicProcedure
    .input(slotsInput)
    .handler(async ({ context, input }) => {
      await limitByIp(context);

      return await listOpenSlots(context.db, { ...input, now: new Date() });
    }),
};
