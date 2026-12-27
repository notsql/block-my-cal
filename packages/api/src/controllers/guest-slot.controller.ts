import { z } from "zod";

import { publicProcedure } from "../index";
import { idSchema } from "../lib/id";
import { enforceLimit } from "../lib/rate-limit";
import { listSlots } from "../services/guest-slot.service";

const MAX_TEAMS = 50;

// No teams is the All team.
export const teamIdsSchema = z.array(idSchema("team")).max(MAX_TEAMS);

export const guestSlotController = {
  list: publicProcedure
    .input(
      z.object({
        slug: z.string().min(1),
        teamIds: teamIdsSchema,
        // From a guest's own link, which may still see the times after the deadline.
        token: z.string().optional(),
      })
    )
    .handler(async ({ context, input }) => {
      if (context.clientIp !== null) {
        await enforceLimit(
          context.slotLimits.byIp,
          context.clientIp,
          "guestSlot"
        );
      }

      return await listSlots(context.db, {
        slug: input.slug,
        teamIds: input.teamIds,
        token: input.token,
        now: new Date(),
      });
    }),
};
