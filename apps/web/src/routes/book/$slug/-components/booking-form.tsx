import { FieldError, FieldGroup } from "@bmc/ui/components/field";
import { Separator } from "@bmc/ui/components/separator";
import { ORPCError } from "@orpc/client";
import { useStore } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { useState } from "react";
import { z } from "zod";
import type { PublicEvent } from "@/components/booking/booking-types";
import { ChoicesFields, timesStep } from "@/components/booking/choices-fields";
import { PickedBar } from "@/components/booking/picked-bar";
import { PrivacyNote } from "@/components/booking/privacy-note";
import { StepHeading } from "@/components/booking/step-heading";
import { useChoices } from "@/components/booking/use-choices";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";
import { BookedMessage } from "./booked-message";

const COULD_NOT_BOOK = "We couldn't book your times. Try again.";

interface Booked {
  email: string;
  teamNames: string[];
  timeCount: number;
}

const detailsSchema = z.object({
  name: z.string().trim().min(1, "Enter your name"),
  email: z.email("Enter an email address like name@example.com"),
});

export const BookingForm = ({
  event,
  localTimeZone,
}: {
  event: PublicEvent;
  localTimeZone: string;
}) => {
  const choices = useChoices(event);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [booked, setBooked] = useState<Booked | null>(null);

  const submit = useMutation(orpc.guestBooking.submit.mutationOptions());

  const form = useAppForm({
    defaultValues: { name: "", email: "" },
    validators: { onSubmit: detailsSchema },
    onSubmit: async ({ value, formApi }) => {
      setSubmitError(null);

      const email = value.email.trim();

      try {
        await submit.mutateAsync({
          slug: event.publicSlug,
          name: value.name.trim(),
          email,
          teamIds: choices.teamIds,
          slotStarts: choices.chosen,
        });
        setBooked({
          email,
          teamNames: event.teams
            .filter(({ id }) => choices.teamIds.includes(id))
            .map(({ name }) => name),
          timeCount: choices.chosen.length,
        });
      } catch (error) {
        const message = errorMessage(error, COULD_NOT_BOOK);

        if (error instanceof ORPCError && error.code === "CONFLICT") {
          formApi.setFieldMeta("email", (meta) => ({
            ...meta,
            errorMap: { ...meta.errorMap, onSubmit: { message } },
          }));
          return;
        }

        setSubmitError(message);
      }
    },
  });

  const details = useStore(form.store, (state) => state.values);

  // Times first: they sit above the details, and are the harder part to redo.
  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();

    if (!choices.hasTimes()) {
      return;
    }

    form.handleSubmit();
  };

  if (booked !== null) {
    return (
      <BookedMessage
        email={booked.email}
        event={event}
        teamNames={booked.teamNames}
        timeCount={booked.timeCount}
      />
    );
  }

  const shownZone = choices.inEventZone ? event.timeZone : localTimeZone;

  return (
    <form className="flex flex-col gap-8" noValidate onSubmit={handleSubmit}>
      <form.AppForm>
        <ChoicesFields
          choices={choices}
          event={event}
          localTimeZone={localTimeZone}
        />
        <Separator />

        <section
          aria-labelledby="details-heading"
          className="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1">
            <StepHeading id="details-heading" step={timesStep(event) + 1}>
              Your details
            </StepHeading>
            <p className="text-muted-foreground text-sm">
              We email you a link to your booking, so you can change it later.
            </p>
          </div>
          <FieldGroup className="gap-4 sm:grid sm:grid-cols-2">
            <form.AppField name="name">
              {(field) => <field.TextField autoComplete="name" label="Name" />}
            </form.AppField>
            <form.AppField name="email">
              {(field) => (
                <field.TextField
                  autoComplete="email"
                  inputMode="email"
                  label="Email"
                  type="email"
                />
              )}
            </form.AppField>
          </FieldGroup>
          {submitError === null ? null : <FieldError>{submitError}</FieldError>}
          <PrivacyNote eventName={event.name} />
        </section>

        <PickedBar
          chosen={choices.chosen}
          hint={
            detailsSchema.safeParse(details).success
              ? undefined
              : "Add your details"
          }
          onClear={choices.clearPicked}
          timeZone={shownZone}
        >
          <form.SubmitButton label="Book" pendingLabel="Booking…" />
        </PickedBar>
      </form.AppForm>
    </form>
  );
};
