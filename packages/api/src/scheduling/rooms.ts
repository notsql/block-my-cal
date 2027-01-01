import { EventFormat } from "@bmc/models/event";
import { MeetingFormat } from "@bmc/models/meeting";
import { covers, roomFreeTime } from "./slots";
import { compareIds } from "./snapshot-index";
import type { EngineEvent, Range, Snapshot } from "./types";

export interface Place {
  format: MeetingFormat;
  roomId: string | null;
}

// Rooms available for the whole slot and holding no overlapping live meeting, by ID.
export const freeRooms = (snapshot: Snapshot, slot: Range): string[] =>
  snapshot.rooms
    .filter((room) => covers(roomFreeTime(snapshot, room), slot))
    .map(({ id }) => id)
    .sort(compareIds);

// Step 3: the format and room for a new meeting, given the rooms free for it by ID, or null
// when a room is required and none is free.
export const placeAmong = (
  { format, requireRoom }: EngineEvent,
  [roomId]: string[]
): Place | null => {
  if (format === EventFormat.Online) {
    return { format: MeetingFormat.Online, roomId: null };
  }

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

export const choosePlace = (snapshot: Snapshot, slot: Range): Place | null =>
  placeAmong(snapshot.event, freeRooms(snapshot, slot));
