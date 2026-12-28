import { ChangeScope } from "@bmc/models/event";
import { Button } from "@bmc/ui/components/button";
import { FieldGroup } from "@bmc/ui/components/field";
import { cn } from "@bmc/ui/lib/utils";

import type { PublicEvent } from "@/components/booking/booking-types";
import { hasQuestions } from "@/components/booking/form-answers";
import { PrivacyNote } from "@/components/booking/privacy-note";
import { QuestionFields } from "@/components/booking/question-fields";
import { StepActions } from "@/components/booking/step-actions";
import { StepHeading } from "@/components/booking/step-heading";
import { FormAlert } from "@/components/form/form-alert";

import { CodeBox } from "./code-box";
import { DraftOffer } from "./draft-offer";
import type { Booking } from "./use-booking";
import { VerifiedEmail } from "./verified-email";

export const DetailsStep = ({
  booking,
  event,
}: {
  booking: Booking;
  event: PublicEvent;
}) => {
  const {
    answers,
    askedEmail,
    details,
    emailCode,
    form,
    isSending,
    isUnlocked,
  } = booking;

  if (askedEmail !== null) {
    return (
      <CodeBox
        email={askedEmail}
        emailCode={emailCode}
        onAlreadyBooked={(message) => {
          booking.refuseCode(askedEmail, message);
        }}
        onChangeEmail={booking.changeEmail}
        onVerified={() => {
          booking.focusAfterCode(askedEmail);
        }}
      />
    );
  }

  const nameField = (
    <form.AppField name="name">
      {(field) => <field.TextField autoComplete="name" isLarge label="Name" />}
    </form.AppField>
  );
  // Around the email, which stays in place as the name appears.
  const nameFirst = event.verifyEmail ? null : nameField;
  const nameAfter = event.verifyEmail && isUnlocked ? nameField : null;
  // Null, not undefined, without it: the field keeps its row, so the input keeps the keyboard if
  // the organiser starts or stops verifying emails meanwhile.
  const getCode = event.verifyEmail ? (
    <Button disabled={isSending} type="submit">
      {isSending ? "Sending code…" : "Get code"}
    </Button>
  ) : null;

  return (
    <section aria-labelledby="details-heading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <StepHeading focusable id="details-heading" step={1}>
          Your details
        </StepHeading>
        <p className="text-muted-foreground text-sm">
          {event.changeScope === ChangeScope.Nothing
            ? "We email you a link to your booking."
            : "We email you a link to your booking, so you can change it later."}
        </p>
      </div>
      <FieldGroup
        className={cn(
          event.verifyEmail ? "gap-6" : "gap-4 sm:grid sm:grid-cols-2"
        )}
      >
        {nameFirst}
        {booking.isVerified ? (
          <VerifiedEmail
            email={booking.typed.email.trim()}
            onChangeEmail={booking.changeEmail}
          />
        ) : (
          <form.AppField name="email">
            {(field) => (
              <field.TextField
                action={getCode}
                autoComplete="email"
                inputMode="email"
                isDisabled={event.verifyEmail && isSending}
                isLarge
                label="Email"
                placeholder="name@example.com"
                type="email"
              />
            )}
          </form.AppField>
        )}
        {nameAfter}
      </FieldGroup>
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
      {isUnlocked ? (
        <StepActions>
          <Button type="submit">Next</Button>
        </StepActions>
      ) : null}
    </section>
  );
};
