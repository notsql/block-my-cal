import { FieldError, FieldGroup } from "@bmc/ui/components/field";
import { Separator } from "@bmc/ui/components/separator";
import { ORPCError } from "@orpc/client";
import { useMutation } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { useState } from "react";
import { z } from "zod";
import type { PublicEvent } from "@/components/booking/booking-types";
import { ChoicesFields } from "@/components/booking/choices-fields";
import { PrivacyNote } from "@/components/booking/privacy-note";
import { useChoices } from "@/components/booking/use-choices";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";
import { BookedMessage } from "./booked-message";

const COULD_NOT_BOOK = "We couldn't book your times. Try again.";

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
  const [bookedEmail, setBookedEmail] = useState<string | null>(null);

  const submit = useMutation(orpc.guestBooking.submit.mutationOptions());

  const form = useAppForm({
    defaultValues: { name: "", email: "" },
    validators: { onSubmit: detailsSchema },
    onSubmit: async ({ value, formApi }) => {
      setSubmitError(null);

      if (!choices.hasTimes()) {
        return;
      }

      const email = value.email.trim();

      try {
        await submit.mutateAsync({
          slug: event.publicSlug,
          name: value.name.trim(),
          email,
          teamIds: choices.teamIds,
          slotStarts: choices.chosen,
        });
        setBookedEmail(email);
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

  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    form.handleSubmit();
  };

  if (bookedEmail !== null) {
    return <BookedMessage email={bookedEmail} event={event} />;
  }

  return (
    <form className="flex flex-col gap-8" noValidate onSubmit={handleSubmit}>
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
          <h2 className="text-base font-semibold" id="details-heading">
            Your details
          </h2>
          <p className="text-muted-foreground text-sm">
            We email you a link to your booking, so you can change it later.
          </p>
        </div>
        <form.AppForm>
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
          <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
            <PrivacyNote eventName={event.name} />
            <div className="shrink-0 self-end sm:self-start">
              <form.SubmitButton label="Book" pendingLabel="Booking…" />
            </div>
          </div>
        </form.AppForm>
      </section>
    </form>
  );
};
