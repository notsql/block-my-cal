import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { toast } from "sonner";

import type { PublicEvent } from "@/components/booking/booking-types";
import { ChoicesFields } from "@/components/booking/choices-fields";
import { PickedBar } from "@/components/booking/picked-bar";
import { useChoices } from "@/components/booking/use-choices";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { nameSchema } from "@/lib/name-schema";
import { orpc } from "@/utils/orpc";

import type { GuestBooking } from "./guest-booking-types";
import { useRefreshBooking } from "./use-refresh-booking";

const NAME_INPUT = 'input[name="name"]';

export const ChangeTimesForm = ({
  booking,
  event,
  localTimeZone,
  onKeep,
  token,
}: {
  booking: GuestBooking;
  event: PublicEvent;
  localTimeZone: string;
  // Offered only when there are times to keep.
  onKeep?: () => void;
  token: string;
}) => {
  const choices = useChoices(event, booking);
  const refresh = useRefreshBooking();
  const save = useMutation(
    orpc.guestBooking.changeSlots.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success("Times saved");
        onKeep?.();
      },
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't save your times."));
      },
    })
  );

  // A guest invited by email alone gives their name with their first choices.
  const needsName = booking.name === "";
  const form = useAppForm({
    defaultValues: { name: "" },
    validators: { onSubmit: needsName ? nameSchema : undefined },
    onSubmit: ({ value }) => {
      if (!choices.hasTimes()) {
        return;
      }

      save.mutate({
        token,
        teamIds: choices.teamIds,
        slotStarts: choices.chosen,
        ...(needsName ? { name: value.name.trim() } : {}),
      });
    },
    // The name may sit screens above the button that was pressed.
    onSubmitInvalid: () => {
      document.querySelector<HTMLElement>(NAME_INPUT)?.focus();
    },
  });

  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    form.handleSubmit();
  };

  return (
    <form className="flex flex-col gap-8" noValidate onSubmit={handleSubmit}>
      {needsName ? (
        <form.AppField name="name">
          {(field) => <field.TextField autoComplete="name" label="Your name" />}
        </form.AppField>
      ) : null}
      <ChoicesFields
        choices={choices}
        event={event}
        localTimeZone={localTimeZone}
      />
      <PickedBar
        chosen={choices.chosen}
        onClear={choices.clearPicked}
        timeZone={choices.inEventZone ? event.timeZone : localTimeZone}
      >
        {onKeep === undefined ? null : (
          <Button onClick={onKeep} type="button" variant="ghost">
            Keep current times
          </Button>
        )}
        <Button disabled={save.isPending} type="submit">
          {save.isPending ? <Spinner /> : null}
          {save.isPending ? "Saving…" : "Save times"}
        </Button>
      </PickedBar>
    </form>
  );
};
