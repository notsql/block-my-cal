import { z } from "zod";

const MAX_ROOM_NAME = 100;

export const roomNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give the room a name")
    .max(MAX_ROOM_NAME, `Keep the name under ${MAX_ROOM_NAME} characters`),
});

export interface RoomView {
  eventId: string;
  id: string;
  name: string;
}
