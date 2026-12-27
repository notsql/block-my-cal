import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { toast } from "sonner";

import type { PublicEvent } from "@/components/booking/booking-types";
import { ChoicesFields } from "@/components/booking/choices-fields";
import { hasQuestions, toFormAnswers } from "@/components/booking/form-answers";
import { PickedBar } from "@/components/booking/picked-bar";
import { useAnswers } from "@/components/booking/use-answers";
import { useChoices } from "@/components/booking/use-choices";
import {
  FIRST_PROBLEM,
  useFocusRequest,
} from "@/components/booking/use-focus-request";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { isRefusal } from "@/lib/is-refusal";
import { nameSchema } from "@/lib/name-schema";
import { orpc } from "@/utils/orpc";

import { AnswersFields } from "./answers-fields";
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
  const choices = useChoices(event, booking, token);
  const formItems = event.form ?? [];
  const asksQuestions = hasQuestions(formItems);
  const answers = useAnswers(formItems, booking.answers);
  const requestFocus = useFocusRequest();
  const refresh = useRefreshBooking();
  const save = useMutation(
    orpc.guestBooking.changeSlots.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(asksQuestions ? "Changes saved" : "Times saved");
        onKeep?.();
      },
      onError: async (error) => {
        toast.error(
          errorMessage(
            error,
            asksQuestions
              ? "We couldn't save your changes."
              : "We couldn't save your times."
          )
        );

        // The form may have changed since the page loaded, so its new questions are fetched.
        if (isRefusal(error, "BAD_REQUEST")) {
          await refresh();
        }
      },
    })
  );

  // A guest invited by email alone gives their name with their first choices.
  const needsName = booking.name === "";
  const form = useAppForm({
    defaultValues: { name: "" },
    validators: { onSubmit: needsName ? nameSchema : undefined },
    onSubmitMeta: { answered: true },
    onSubmit: ({ value, meta }) => {
      if (!meta.answered) {
        requestFocus(FIRST_PROBLEM);
        return;
      }

      if (!choices.hasTimes()) {
        return;
      }

      save.mutate({
        token,
        teamIds: choices.teamIds,
        slotStarts: choices.chosen,
        ...(needsName ? { name: value.name.trim() } : {}),
        ...(asksQuestions
          ? { answers: toFormAnswers(formItems, answers.answers) }
          : {}),
      });
    },
    // The name may sit screens above the button that was pressed.
    onSubmitInvalid: () => {
      document.querySelector<HTMLElement>(NAME_INPUT)?.focus();
    },
  });

  const saveLabel = asksQuestions ? "Save changes" : "Save times";
  const saveText = save.isPending ? "Saving…" : saveLabel;

  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    form.handleSubmit({ answered: answers.check(formItems) });
  };

  return (
    <form className="flex flex-col gap-8" noValidate onSubmit={handleSubmit}>
      {needsName ? (
        <form.AppField name="name">
          {(field) => (
            <field.TextField autoComplete="name" isLarge label="Your name" />
          )}
        </form.AppField>
      ) : null}
      {asksQuestions ? (
        <AnswersFields answers={answers} form={formItems} />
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
            {asksQuestions ? "Keep what I have" : "Keep current times"}
          </Button>
        )}
        <Button disabled={save.isPending} type="submit">
          {save.isPending ? <Spinner /> : null}
          {saveText}
        </Button>
      </PickedBar>
    </form>
  );
};
