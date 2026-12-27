import { FieldError } from "@bmc/ui/components/field";

import type { PublicEvent } from "@/components/booking/booking-types";
import { rangesByDay, slotRanges } from "@/components/booking/slot-days";
import { StepHeading } from "@/components/booking/step-heading";
import { TeamSwatch } from "@/components/event/team-swatch";
import { useFormat } from "@/components/use-format";
import { zoneName } from "@/lib/zone-name";

import { StepId } from "./form-steps";
import { ReviewAnswers } from "./review-answers";
import { ReviewPart } from "./review-part";
import { StepActions } from "./step-actions";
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
  const format = useFormat();
  const timeZone = choices.inEventZone ? event.timeZone : localTimeZone;
  const days = rangesByDay(
    slotRanges(choices.chosen, event.slotMinutes),
    timeZone,
    format
  );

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
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {event.teams.map(({ id, name }, index) =>
                choices.teamIds.includes(id) ? (
                  <li className="flex items-center gap-1.5" key={id}>
                    <TeamSwatch index={index} />
                    {name}
                  </li>
                ) : null
              )}
            </ul>
          </ReviewPart>
        ) : null}
        <ReviewPart
          editName="times"
          onEdit={() => goTo(StepId.Times)}
          title="Your times"
        >
          <p className="text-muted-foreground text-sm">
            Times in {zoneName(timeZone)}
          </p>
          <ul className="flex flex-col gap-1 text-sm">
            {days.map(({ day, label, times }) => (
              <li className="flex gap-3 tabular-nums" key={day}>
                <span className="w-20 shrink-0 font-medium">{label}</span>
                <span>{times}</span>
              </li>
            ))}
          </ul>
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
