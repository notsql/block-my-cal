import { Button } from "@bmc/ui/components/button";
import { FieldError } from "@bmc/ui/components/field";
import { useMutation } from "@tanstack/react-query";
import type { FormEvent } from "react";

import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { roomNameSchema } from "./room-name-schema";
import type { Room } from "./room-types";
import { useRefreshRooms } from "./use-refresh-rooms";

const COULD_NOT_RENAME = "We couldn't rename the room. Try again.";

export const RenameRoomForm = ({
  onDone,
  room,
}: {
  onDone: () => void;
  room: Room;
}) => {
  const refresh = useRefreshRooms();
  const updateRoom = useMutation(
    orpc.room.update.mutationOptions({
      onSuccess: async () => {
        await refresh();
        onDone();
      },
    })
  );

  const form = useAppForm({
    defaultValues: { name: room.name },
    validators: { onSubmit: roomNameSchema },
    onSubmit: async ({ value }) => {
      await updateRoom
        .mutateAsync({
          eventId: room.eventId,
          roomId: room.id,
          name: value.name.trim(),
        })
        .catch(() => undefined);
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };

  return (
    <form
      className="flex w-full flex-col gap-2"
      noValidate
      onSubmit={handleSubmit}
    >
      <form.AppForm>
        <form.AppField name="name">
          {(field) => (
            <field.TextField
              action={
                <>
                  <Button onClick={onDone} type="button" variant="ghost">
                    Cancel
                  </Button>
                  <form.SubmitButton label="Save" pendingLabel="Saving…" />
                </>
              }
              label="Room name"
            />
          )}
        </form.AppField>
        {updateRoom.isError ? (
          <FieldError>
            {errorMessage(updateRoom.error, COULD_NOT_RENAME)}
          </FieldError>
        ) : null}
      </form.AppForm>
    </form>
  );
};
