import { FieldError } from "@bmc/ui/components/field";

import type { PublicEvent } from "@/components/booking/booking-types";
import { ReviewAnswers } from "@/components/booking/review-answers";
import { ReviewPart } from "@/components/booking/review-part";
import { ReviewTeams } from "@/components/booking/review-teams";
import { ReviewTimes } from "@/components/booking/review-times";
import { StepActions } from "@/components/booking/step-actions";
import { StepHeading } from "@/components/booking/step-heading";

import { StepId } from "./form-steps";
import type { Booking } from "./use-booking";

const LIST_CLASS = "flex flex-col gap-3 text-sm";

// Everything about to be sent, to check before it is.
export const ReviewStep = ({
  booking,
  event,
  localTimeZone,
}: {
  booking: Booking;
  event: PublicEvent;
  localTimeZone: string;
}) => {
  const { answers, choices, details, form, goTo, steps, submission, typed } =
    booking;

  return (
    <section aria-labelledby="review-heading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <StepHeading focusable id="review-heading" step={booking.stepIndex + 1}>
          Check your booking
        </StepHeading>
        <p className="text-muted-foreground text-sm">
          Nothing is sent until you book.
        </p>
      </div>
      <div className="flex flex-col gap-4">
        <ReviewPart
          editName="details"
          onEdit={() => goTo(StepId.Details)}
          title="Details"
        >
          <dl className={LIST_CLASS}>
            <div className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground">Name</dt>
              <dd className="wrap-break-word">{typed.name.trim()}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground">Email</dt>
              <dd className="break-all">{typed.email.trim()}</dd>
            </div>
            <ReviewAnswers answers={answers.answers} questions={details} />
          </dl>
        </ReviewPart>
        {steps.map(({ id, label, part }) =>
          part === undefined || part.questions.length === 0 ? null : (
            <ReviewPart
              editName={label}
              key={id}
              onEdit={() => goTo(id)}
              title={label}
            >
              <dl className={LIST_CLASS}>
                <ReviewAnswers
                  answers={answers.answers}
                  questions={part.questions}
                />
              </dl>
            </ReviewPart>
          )
        )}
        {event.teams.length > 1 ? (
          <ReviewPart
            editName="teams"
            onEdit={() => goTo(StepId.Teams)}
            title="Who you'd like to meet"
          >
            <ReviewTeams teamIds={choices.teamIds} teams={event.teams} />
          </ReviewPart>
        ) : null}
        <ReviewPart
          editName="times"
          onEdit={() => goTo(StepId.Times)}
          title="Your times"
        >
          <ReviewTimes
            slotMinutes={event.slotMinutes}
            slotStarts={choices.chosen}
            timeZone={choices.inEventZone ? event.timeZone : localTimeZone}
          />
        </ReviewPart>
      </div>
      {submission.error === null ? null : (
        <FieldError>{submission.error}</FieldError>
      )}
      <StepActions onBack={booking.goBack}>
        <form.SubmitButton label="Book" pendingLabel="Booking…" />
      </StepActions>
    </section>
  );
};
