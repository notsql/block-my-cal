import { roomNameSchema } from "@bmc/models/room";
import { z } from "zod";

import { eventProcedure, organiserProcedure, syncsEventSheet } from "../index";
import { idSchema } from "../lib/id";
import {
  createRoom,
  deleteRoom,
  listRooms,
  updateRoom,
} from "../services/room.service";

const eventIdInput = z.object({ eventId: idSchema("evt") });

const roomInput = z.object({
  eventId: idSchema("evt"),
  roomId: idSchema("room"),
});

export const roomController = {
  list: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) => await listRooms(context.db, context.member.eventId)
    ),
  create: organiserProcedure
    .input(eventIdInput.extend(roomNameSchema.shape))
    .handler(
      async ({ context, input }) =>
        await createRoom(context.db, {
          eventId: context.member.eventId,
          name: input.name,
        })
    ),
  update: organiserProcedure
    .use(syncsEventSheet)
    .input(roomInput.extend(roomNameSchema.shape))
    .handler(
      async ({ context, input }) =>
        await updateRoom(context.db, {
          eventId: context.member.eventId,
          roomId: input.roomId,
          name: input.name,
        })
    ),
  delete: organiserProcedure
    .use(syncsEventSheet)
    .input(roomInput)
    .handler(async ({ context, input }) => {
      await deleteRoom(context.db, {
        eventId: context.member.eventId,
        roomId: input.roomId,
      });
    }),
};
