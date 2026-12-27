import { Button } from "@bmc/ui/components/button";
import { FieldGroup } from "@bmc/ui/components/field";

import type { PublicEvent } from "@/components/booking/booking-types";
import { hasQuestions } from "@/components/booking/form-answers";
import { PrivacyNote } from "@/components/booking/privacy-note";
import { QuestionFields } from "@/components/booking/question-fields";
import { StepHeading } from "@/components/booking/step-heading";
import { FormAlert } from "@/components/form/form-alert";

import { CodeBox } from "./code-box";
import { ContinueDraft } from "./continue-draft";
import { DraftOffer } from "./draft-offer";
import { StepActions } from "./step-actions";
import type { Booking } from "./use-booking";
import { CodePurpose } from "./use-email-code";

export const DetailsStep = ({
  booking,
  event,
}: {
  booking: Booking;
  event: PublicEvent;
}) => {
  const { answers, details, emailCode, form } = booking;
  const { request } = emailCode;

  return (
    <section aria-labelledby="details-heading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <StepHeading focusable id="details-heading" step={1}>
          Your details
        </StepHeading>
        <p className="text-muted-foreground text-sm">
          {event.allowChanges === false
            ? "We email you a link to your booking."
            : "We email you a link to your booking, so you can change it later."}
        </p>
      </div>
      <ContinueDraft
        email={booking.typed.email}
        emailCode={emailCode}
        error={booking.finderError}
        onError={booking.setFinderError}
      />
      <FieldGroup className="gap-4 sm:grid sm:grid-cols-2">
        <form.AppField name="name">
          {(field) => (
            <field.TextField autoComplete="name" isLarge label="Name" />
          )}
        </form.AppField>
        <form.AppField
          listeners={{ onChange: booking.changeEmail }}
          name="email"
        >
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
      </FieldGroup>
      {request?.purpose === CodePurpose.Book ? (
        <CodeBox
          emailCode={emailCode}
          onAlreadyBooked={booking.refuseEmail}
          request={request}
        />
      ) : null}
      {booking.offeredDraft === null ? null : (
        <DraftOffer onKeep={booking.keepTyped} onUse={booking.takeDraft} />
      )}
      {details.length === 0 ? null : (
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
      <StepActions>
        {event.verifyEmail === true ? (
          <form.SubmitButton label="Next" pendingLabel="Sending code…" />
        ) : (
          <Button type="submit">Next</Button>
        )}
      </StepActions>
    </section>
  );
};
