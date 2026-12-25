import { FieldError } from "@bmc/ui/components/field";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { useAppForm } from "@/components/form/use-app-form";
import { editCache } from "@/lib/edit-cache";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { roomBlocks } from "./room-blocks";
import {
  defaultRoomHours,
  endMinutes,
  HoursChoice,
  newRoomSchema,
} from "./room-hours";
import { RoomHoursField } from "./room-hours-field";
import type { Room, RoomEvent } from "./room-types";
import { useRefreshRoomHours } from "./use-refresh-room-hours";
import { useRefreshRooms } from "./use-refresh-rooms";

const COULD_NOT_ADD = "We couldn't add the room. Try again.";
const COULD_NOT_SAVE_HOURS =
  "Room added, but we couldn't save its availability. Set it from the room's page.";
// The API takes no more at once.
const MAX_BLOCKS = 500;

export const AddRoomForm = ({
  event,
  onAdded,
}: {
  event: RoomEvent;
  onAdded: (room: Room) => void;
}) => {
  const queryClient = useQueryClient();
  const refresh = useRefreshRooms();
  const refreshHours = useRefreshRoomHours();
  const eventId = event.id;
  // Listed at once under a stand-in id; the refresh swaps in the real room.
  const createRoom = useMutation(
    orpc.room.create.mutationOptions({
      onMutate: async ({ name }) =>
        await editCache<Room[]>(
          queryClient,
          orpc.room.list.key({ input: { eventId } }),
          (rooms) => [
            ...rooms,
            { eventId, id: `pending_${crypto.randomUUID()}`, name },
          ]
        ),
      onError: (_error, _room, undo) => {
        undo?.();
      },
      onSettled: refresh,
    })
  );

  const setBlocks = useMutation(orpc.availabilityBlock.set.mutationOptions());

  const form = useAppForm({
    defaultValues: { name: "", hours: defaultRoomHours(event) },
    validators: { onSubmit: newRoomSchema },
    onSubmit: async ({ value: { hours, name }, formApi }) => {
      const created = await createRoom
        .mutateAsync({ eventId, name: name.trim() })
        .catch(() => null);

      if (created === null) {
        return;
      }

      const blocks =
        hours.choice === HoursChoice.Later
          ? []
          : roomBlocks({ ...event, ...hours, to: endMinutes(hours.to) });
      // The room is there whatever happens to its hours, so the form never adds it again.
      const saved =
        blocks.length === 0 ||
        (await setBlocks
          .mutateAsync({
            eventId,
            owner: { roomId: created.id },
            blocks: blocks.slice(0, MAX_BLOCKS),
          })
          .then(() => true)
          .catch(() => false));

      if (saved) {
        toast.success("Room added");
      } else {
        toast.error(COULD_NOT_SAVE_HOURS);
      }

      formApi.reset();
      onAdded(created);
      await refreshHours();
    },
  });

  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    form.handleSubmit();
  };

  return (
    <form className="flex flex-col gap-6" noValidate onSubmit={handleSubmit}>
      <form.AppForm>
        <div className="flex flex-col gap-2">
          <form.AppField name="name">
            {(field) => <field.TextField label="Room name" />}
          </form.AppField>
          {createRoom.isError ? (
            <FieldError>
              {errorMessage(createRoom.error, COULD_NOT_ADD)}
            </FieldError>
          ) : null}
        </div>
        <form.AppField name="hours">
          {() => <RoomHoursField event={event} />}
        </form.AppField>
        <div className="flex justify-end">
          <form.SubmitButton label="Add room" pendingLabel="Adding…" />
        </div>
      </form.AppForm>
    </form>
  );
};
