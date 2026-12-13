import { FieldError } from "@bmc/ui/components/field";
import { useMutation } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { roomNameSchema } from "./room-name-schema";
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
  const refresh = useRefreshRooms();
  const createRoom = useMutation(
    orpc.room.create.mutationOptions({ onSuccess: refresh })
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
