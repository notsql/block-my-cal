import { z } from "zod";

import type { Context } from "../context";
import { publicProcedure } from "../index";
import { idSchema } from "../lib/id";
import { enforceLimit } from "../lib/rate-limit";
import { listOfferedTimes } from "../services/guest-slot.service";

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
};
