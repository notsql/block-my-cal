import { roomNameSchema } from "@bmc/models/room";
import { FieldError } from "@bmc/ui/components/field";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { useAppForm } from "@/components/form/use-app-form";
import { editCache } from "@/lib/edit-cache";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Room } from "./room-types";
import { useRefreshRooms } from "./use-refresh-rooms";

const COULD_NOT_ADD = "We couldn't add the room. Try again.";

export const AddRoomForm = ({
  eventId,
  onAdded,
}: {
  eventId: string;
  onAdded: (room: Room) => void;
}) => {
  const queryClient = useQueryClient();
  const refresh = useRefreshRooms();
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

  const form = useAppForm({
    defaultValues: { name: "" },
    validators: { onSubmit: roomNameSchema },
    onSubmit: async ({ value, formApi }) => {
      await createRoom
        .mutateAsync({ eventId, name: value.name.trim() })
        .then((created) => {
          formApi.reset();
          toast.success("Room added");
          onAdded(created);
        })
        .catch(() => undefined);
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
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
        <div className="flex justify-end">
          <form.SubmitButton label="Add room" pendingLabel="Adding…" />
        </div>
      </form.AppForm>
    </form>
  );
};
