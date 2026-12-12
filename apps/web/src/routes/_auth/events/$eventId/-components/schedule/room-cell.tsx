import { MeetingFormat } from "@bmc/models/meeting";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";

import { BusyLabel } from "./busy-label";
import { INLINE_TRIGGER } from "./inline-trigger";
import { MeetingPlace } from "./meeting-place";
import type { Meeting } from "./meeting-types";
import { MoveMeetingDialog } from "./move-meeting-dialog";
import type { Room } from "./room-types";
import { useMoveMeeting } from "./use-move-meeting";

// Where the meeting is. Organisers move an in-person one to another room at the same time:
// free rooms first, then busy ones greyed out, which can still be picked by hand.
export const RoomCell = ({
  canManage,
  free,
  meeting,
  name,
  rooms,
}: {
  canManage: boolean;
  // Rooms free at the meeting's time; undefined until known.
  free: string[] | undefined;
  meeting: Meeting;
  name: string;
  rooms: Room[];
}) => {
  const move = useMoveMeeting(meeting);

  if (!canManage || meeting.format === MeetingFormat.Online) {
    return <MeetingPlace format={meeting.format} room={meeting.room} />;
  }

  // The meeting's own room is never busy with itself.
  const isFree = (room: Room): boolean =>
    free === undefined ||
    room.id === meeting.room?.id ||
    free.includes(room.id);
  const options = [
    ...rooms.filter(isFree),
    ...rooms.filter((room) => !isFree(room)),
  ];
  const items = options.map((room) => ({ value: room.id, label: room.name }));

  const choose = (roomId: string | null) => {
    if (roomId === null || roomId === meeting.room?.id) {
      return;
    }

    move.request({ startsAt: meeting.startsAt, roomId });
  };

  return (
    <>
      <Select
        disabled={move.pending}
        items={items}
        onValueChange={choose}
        value={meeting.room?.id ?? null}
      >
        <SelectTrigger
          aria-label={`Room, ${name}`}
          className={INLINE_TRIGGER}
          size="sm"
        >
          <SelectValue placeholder="No room" />
        </SelectTrigger>
        <SelectContent align="start" alignItemWithTrigger={false}>
          {options.map((room) => (
            <SelectItem key={room.id} value={room.id}>
              {isFree(room) ? room.name : <BusyLabel>{room.name}</BusyLabel>}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <MoveMeetingDialog
        onConfirm={move.confirm}
        onOpenChange={move.changeConfirming}
        open={move.confirming}
      />
    </>
  );
};
