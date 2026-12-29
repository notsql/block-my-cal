import { z } from "zod";

import { eventProcedure, guardsOwner, syncsEventSheet } from "../index";
import { idSchema } from "../lib/id";
import { listBlocks } from "../services/availability-block.service";
import { setBlocksWithRepairs } from "../services/meeting-repair.service";

const MAX_BLOCKS = 500;

// Exactly one owner: strict objects refuse a member and a room together.
const ownerSchema = z.union([
  z.strictObject({ memberId: idSchema("mbr") }),
  z.strictObject({ roomId: idSchema("room") }),
]);

const blockSchema = z
  .object({ startsAt: z.date(), endsAt: z.date() })
  .refine((block) => block.endsAt > block.startsAt, {
    message: "endsAt must be after startsAt",
    path: ["endsAt"],
  });

const ownerInput = z.object({ eventId: idSchema("evt"), owner: ownerSchema });

export const availabilityBlockController = {
  list: eventProcedure.input(ownerInput).handler(
    async ({ context, input }) =>
      await listBlocks(context.db, {
        eventId: context.member.eventId,
        owner: input.owner,
      })
  ),
  set: eventProcedure
    .use(syncsEventSheet)
    .input(ownerInput.extend({ blocks: z.array(blockSchema).max(MAX_BLOCKS) }))
    .use(guardsOwner)
    .handler(
      async ({ context, input }) =>
        await setBlocksWithRepairs(context.db, {
          eventId: context.member.eventId,
          owner: input.owner,
          blocks: input.blocks,
          replyToId: context.member.id,
          now: new Date(),
        })
    ),
};
