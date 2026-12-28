import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@bmc/ui/components/alert-dialog";
import { Field, FieldLabel } from "@bmc/ui/components/field";
import { Input } from "@bmc/ui/components/input";
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { ChangeEvent, FormEvent } from "react";
import { useId, useState } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../-components/event-detail";

const CONFIRMATION = "delete";

export const DeleteEventDialog = ({
  event,
  onOpenChange,
  open,
}: {
  event: EventDetail;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => {
  const id = useId();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [typed, setTyped] = useState("");
  const matches = typed.trim().toLowerCase() === CONFIRMATION;
  const deleteEvent = useMutation(
    orpc.event.delete.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: orpc.event.list.key(),
        });
        toast.success(`${event.name} was deleted`);
        navigate({ to: "/events" });
      },
      onError: (error) => {
        toast.error(errorMessage(error, "Something went wrong. Try again."));
      },
    })
  );

  const changeOpen = (next: boolean) => {
    onOpenChange(next);
    setTyped("");
  };

  const handleType = (change: ChangeEvent<HTMLInputElement>) => {
    setTyped(change.target.value);
  };

  const handleSubmit = (submit: FormEvent<HTMLFormElement>) => {
    submit.preventDefault();

    if (matches && !deleteEvent.isPending) {
      deleteEvent.mutate({ eventId: event.id });
    }
  };

  return (
    <AlertDialog onOpenChange={changeOpen} open={open}>
      <AlertDialogContent>
        <form className="grid gap-6" noValidate onSubmit={handleSubmit}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {event.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Its teams, availability, guests and meetings are deleted with it.
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Field>
            <FieldLabel htmlFor={id}>
              {`Type ${CONFIRMATION} to confirm`}
            </FieldLabel>
            <Input
              autoCapitalize="none"
              autoComplete="off"
              className="h-10"
              id={id}
              onChange={handleType}
              spellCheck={false}
              value={typed}
            />
          </Field>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep event</AlertDialogCancel>
            <AlertDialogAction
              disabled={!matches || deleteEvent.isPending}
              type="submit"
              variant="destructive"
            >
              {deleteEvent.isPending ? <Spinner /> : null}
              Delete {event.name}
            </AlertDialogAction>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
};
