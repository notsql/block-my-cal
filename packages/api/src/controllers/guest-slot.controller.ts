import { z } from "zod";

import { publicProcedure } from "../index";
import { moduleError } from "../lib/errors";
import { idSchema } from "../lib/id";
import { listSlots } from "../services/guest-slot.service";

const MAX_TEAMS = 50;

export const teamIdsSchema = z.array(idSchema("team")).min(1).max(MAX_TEAMS);

export const guestSlotController = {
  list: publicProcedure
    .input(z.object({ slug: z.string().min(1), teamIds: teamIdsSchema }))
    .handler(async ({ context, input }) => {
      if (context.clientIp !== null) {
        const { success } = await context.slotLimits.byIp.limit({
          key: context.clientIp,
        });

        if (!success) {
          throw moduleError(
            "guestSlot",
            "TOO_MANY_REQUESTS",
            "Too many requests; try again later"
          );
        }
      }

      return await listSlots(context.db, {
        slug: input.slug,
        teamIds: input.teamIds,
        now: new Date(),
      });
    }),
};
