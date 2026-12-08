import { z } from "zod";

import { eventProcedure } from "../index";
import { idSchema } from "../lib/id";
import {
  createRoom,
  deleteRoom,
  listRooms,
  updateRoom,
} from "../services/room.service";

const MAX_NAME_LENGTH = 100;

const eventIdInput = z.object({ eventId: idSchema("evt") });

const roomInput = z.object({
  eventId: idSchema("evt"),
  roomId: idSchema("room"),
});

const nameShape = { name: z.string().trim().min(1).max(MAX_NAME_LENGTH) };

export const roomController = {
  list: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) => await listRooms(context.db, context.member.eventId)
    ),
  create: eventProcedure.input(eventIdInput.extend(nameShape)).handler(
    async ({ context, input }) =>
      await createRoom(context.db, {
        eventId: context.member.eventId,
        name: input.name,
      })
  ),
  update: eventProcedure.input(roomInput.extend(nameShape)).handler(
    async ({ context, input }) =>
      await updateRoom(context.db, {
        eventId: context.member.eventId,
        roomId: input.roomId,
        name: input.name,
      })
  ),
  delete: eventProcedure
    .input(roomInput)
    .handler(async ({ context, input }) => {
      await deleteRoom(context.db, {
        eventId: context.member.eventId,
        roomId: input.roomId,
      });
    }),
};
