import { z } from "zod";

import { publicProcedure } from "../index";
import { idSchema } from "../lib/id";
import { listSlots } from "../services/guest-slot.service";

const MAX_TEAMS = 50;

export const teamIdsSchema = z.array(idSchema("team")).min(1).max(MAX_TEAMS);

export const guestSlotController = {
  list: publicProcedure
    .input(z.object({ slug: z.string().min(1), teamIds: teamIdsSchema }))
    .handler(
      async ({ context, input }) =>
        await listSlots(context.db, {
          slug: input.slug,
          teamIds: input.teamIds,
          now: new Date(),
        })
    ),
};
