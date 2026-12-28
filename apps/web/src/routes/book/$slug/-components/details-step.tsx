import { Button } from "@bmc/ui/components/button";
import { FieldGroup } from "@bmc/ui/components/field";

import type { PublicEvent } from "@/components/booking/booking-types";
import { hasQuestions } from "@/components/booking/form-answers";
import { PrivacyNote } from "@/components/booking/privacy-note";
import { QuestionFields } from "@/components/booking/question-fields";
import { StepHeading } from "@/components/booking/step-heading";
import { FormAlert } from "@/components/form/form-alert";

import { CodeBox } from "./code-box";
import { DraftOffer } from "./draft-offer";
import { StepActions } from "./step-actions";
import type { Booking } from "./use-booking";

export const DetailsStep = ({
  booking,
  event,
}: {
  booking: Booking;
  event: PublicEvent;
}) => {
  const { answers, askedEmail, details, emailCode, form, isUnlocked } = booking;
  const isWaiting = askedEmail !== null || booking.offeredDraft !== null;
  const nameField = (
    <form.AppField name="name">
      {(field) => <field.TextField autoComplete="name" isLarge label="Name" />}
    </form.AppField>
  );
  // Around the email, which stays in place as the name appears.
  const nameFirst = event.verifyEmail ? null : nameField;
  const nameAfter = event.verifyEmail && isUnlocked ? nameField : null;

  return (
    <section aria-labelledby="details-heading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <StepHeading focusable id="details-heading" step={1}>
          Your details
        </StepHeading>
        <p className="text-muted-foreground text-sm">
          {event.allowChanges
            ? "We email you a link to your booking, so you can change it later."
            : "We email you a link to your booking."}
        </p>
      </div>
      <FieldGroup className="gap-4 sm:grid sm:grid-cols-2">
        {nameFirst}
        <form.AppField name="email">
          {(field) => (
            <field.TextField
              autoComplete="email"
              inputMode="email"
              isLarge
              label="Email"
              placeholder="name@example.com"
              type="email"
            />
          )}
        </form.AppField>
        {nameAfter}
      </FieldGroup>
      {askedEmail === null ? null : (
        <CodeBox
          email={askedEmail}
          emailCode={emailCode}
          onAlreadyBooked={(message) => {
            booking.refuseCode(askedEmail, message);
          }}
          onVerified={() => {
            booking.focusAfterCode(askedEmail);
          }}
        />
      )}
      {booking.offeredDraft === null ? null : (
        <DraftOffer
          onContinue={booking.continueDraft}
          onStartNew={booking.startNew}
        />
      )}
      {details.length === 0 || !isUnlocked ? null : (
        <QuestionFields
          answers={answers.answers}
          errors={answers.errors}
          items={details}
          onChange={answers.change}
        />
      )}
      <PrivacyNote
        eventName={event.name}
        hasQuestions={hasQuestions(booking.formItems)}
      />
      <FormAlert message={booking.detailsError} />
      {isWaiting ? null : (
        <StepActions>
          {isUnlocked ? (
            <Button type="submit">Next</Button>
          ) : (
            <Button disabled={booking.isSending} type="submit">
              {booking.isSending ? "Sending code…" : "Continue"}
            </Button>
          )}
        </StepActions>
      )}
    </section>
  );
};
