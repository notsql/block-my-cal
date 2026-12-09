import { EventFormat } from "@bmc/models/event";
import { MeetingFormat } from "@bmc/models/meeting";
import { covers, overlaps } from "./slots";
import { compareIds, indexOf } from "./snapshot-index";
import type { Range, Snapshot } from "./types";

export interface Place {
  format: MeetingFormat;
  roomId: string | null;
}

// Rooms whose blocks cover the slot and that hold no overlapping live meeting, by ID.
export const freeRooms = (snapshot: Snapshot, slot: Range): string[] => {
  const { byRoom } = indexOf(snapshot);

  return snapshot.rooms
    .filter(
      (room) =>
        covers(room.blocks, slot) &&
        !(byRoom.get(room.id) ?? []).some((meeting) => overlaps(meeting, slot))
    )
    .map(({ id }) => id)
    .sort(compareIds);
};

// Step 3: the format and room for a new meeting at a slot, or null when the slot fails
// because a room is required and none is free.
export const choosePlace = (snapshot: Snapshot, slot: Range): Place | null => {
  const { format, requireRoom } = snapshot.event;

  if (format === EventFormat.Online) {
    return { format: MeetingFormat.Online, roomId: null };
  }

  const [roomId] = freeRooms(snapshot, slot);

  if (roomId) {
    return { format: MeetingFormat.InPerson, roomId };
  }

  if (requireRoom) {
    return null;
  }

  if (format === EventFormat.Hybrid) {
    return { format: MeetingFormat.Online, roomId: null };
  }

  return { format: MeetingFormat.InPerson, roomId: null };
};
