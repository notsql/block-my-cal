import { MeetingFormat } from "@bmc/models/meeting";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";
import { cn } from "@bmc/ui/lib/utils";
import { PlusIcon } from "lucide-react";
import { useState } from "react";

import { NewRoomDialog } from "../../settings/rooms/-components/new-room-dialog";
import type { RoomEvent } from "../../settings/rooms/-components/room-types";

import { BusyLabel } from "./busy-label";
import { CURRENT_ITEM, CurrentChoice } from "./current-choice";
import { CHIP_TRIGGER, PLAIN } from "./inline-trigger";
import { MeetingPlace } from "./meeting-place";
import type { Meeting } from "./meeting-types";
import { MoveMeetingDialog } from "./move-meeting-dialog";
import { RoomText } from "./room-text";
import type { Room } from "./room-types";
import { ShowAllItem } from "./show-all-item";
import { useMoveMeeting } from "./use-move-meeting";
import { WarningIcon } from "./warning-icon";

const ADD_ROOM = "add-room";

const RoomLabel = ({
  busy,
  current,
  name,
}: {
  busy: boolean;
  current: boolean;
  name: string;
}) => {
  if (current) {
    return <CurrentChoice>{name}</CurrentChoice>;
  }

  if (busy) {
    return <BusyLabel>{name}</BusyLabel>;
  }

  return name;
};

// Where the meeting is. Organisers move an in-person one to another room free at the same
// time; busy ones, greyed out, are shown on request and can still be picked.
export const RoomCell = ({
  busy,
  canManage,
  event,
  free,
  meeting,
  name,
  rooms,
  selecting = false,
}: {
  // The meeting's own room is taken at its time.
  busy: boolean;
  canManage: boolean;
  event: RoomEvent;
  // Rooms free at the meeting's time; undefined until known.
  free: string[] | undefined;
  meeting: Meeting;
  name: string;
  rooms: Room[];
  // Plain text while the phone's guests are being selected.
  selecting?: boolean;
}) => {
  const move = useMoveMeeting(meeting);
  const [showAll, setShowAll] = useState(false);
  const [adding, setAdding] = useState(false);

  if (!canManage || meeting.format === MeetingFormat.Online) {
    return <MeetingPlace format={meeting.format} room={meeting.room} />;
  }

  if (selecting) {
    return <RoomText busy={busy} room={meeting.room} />;
  }

  // The meeting's own room is never busy with itself.
  const isFree = (room: Room): boolean =>
    free === undefined ||
    room.id === meeting.room?.id ||
    free.includes(room.id);
  const busyRooms = rooms.filter((room) => !isFree(room));
  const options = [...rooms.filter(isFree), ...(showAll ? busyRooms : [])];
  const items = options.map((room) => ({ value: room.id, label: room.name }));

  const currentRoomId = meeting.room?.id;

  const clearRoom = () => {
    move.request({ startsAt: meeting.startsAt, roomId: null });
  };
  const choose = (roomId: string | null) => {
    if (roomId === null || roomId === ADD_ROOM || roomId === meeting.room?.id) {
      return;
    }

    move.request({ startsAt: meeting.startsAt, roomId });
  };
  const changeOpen = (open: boolean) => {
    if (!open) {
      setShowAll(false);
    }
  };
  const show = () => {
    setShowAll(true);
  };
  const startAdding = () => {
    setAdding(true);
  };
  // A room just added is free, so the meeting moves straight into it.
  const added = (room: Room) => {
    setAdding(false);
    move.request({ startsAt: meeting.startsAt, roomId: room.id });
  };

  const warning = busy && meeting.room !== null;

  return (
    <>
      <span className={cn(PLAIN, warning ? "text-destructive" : undefined)}>
        {warning && meeting.room !== null ? (
          <WarningIcon label={`${meeting.room.name} is busy at this time`} />
        ) : null}
        <Select
          disabled={move.pending}
          items={items}
          onOpenChange={changeOpen}
          onValueChange={choose}
          value={meeting.room?.id ?? null}
        >
          <SelectTrigger
            aria-label={`Room, ${name}`}
            className={CHIP_TRIGGER}
            size="sm"
          >
            <SelectValue placeholder="No room" />
          </SelectTrigger>
          <SelectContent
            align="start"
            alignItemWithTrigger={false}
            className="w-auto"
          >
            {options.map((room) => (
              <SelectItem
                className={room.id === currentRoomId ? CURRENT_ITEM : undefined}
                key={room.id}
                // Pressing the meeting's own room again clears it.
                onClick={room.id === currentRoomId ? clearRoom : undefined}
                value={room.id}
              >
                <RoomLabel
                  busy={!isFree(room)}
                  current={room.id === currentRoomId}
                  name={room.name}
                />
              </SelectItem>
            ))}
            {showAll ? null : (
              <ShowAllItem count={busyRooms.length} onShow={show} />
            )}
            <SelectItem
              className="text-muted-foreground"
              onClick={startAdding}
              value={ADD_ROOM}
            >
              <PlusIcon aria-hidden="true" />
              Add new room…
            </SelectItem>
          </SelectContent>
        </Select>
      </span>
      <NewRoomDialog
        event={event}
        onAdded={added}
        onOpenChange={setAdding}
        open={adding}
      />
      <MoveMeetingDialog
        onConfirm={move.confirm}
        onOpenChange={move.changeConfirming}
        open={move.confirming}
      />
    </>
  );
};
