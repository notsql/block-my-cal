import { Button } from "@bmc/ui/components/button";

import { BookingLayout } from "@/components/booking/booking-layout";
import { BookingSteps } from "@/components/booking/booking-steps";
import type { PublicEvent } from "@/components/booking/booking-types";
import { FormMessage } from "@/components/booking/form-message";
import { TeamsStep } from "@/components/booking/teams-step";
import { TimesStep } from "@/components/booking/times-step";
import { StepSlide } from "@/components/step-slide";
import { useStepDirection } from "@/components/use-step-direction";

import { DRAFT_SAVED, NO_TIMES_HINT } from "./booking-copy";
import { DetailsStep } from "./details-step";
import { StepId } from "./form-steps";
import { ReviewStep } from "./review-step";
import { SectionStep } from "./section-step";
import { useBooking } from "./use-booking";

export const BookingForm = ({
  event,
  localTimeZone,
}: {
  event: PublicEvent;
  localTimeZone: string;
}) => {
  const booking = useBooking(event);
  const { form, part, stepId, stepIndex, steps } = booking;
  const slideFrom = useStepDirection(stepIndex);

  return (
    <BookingLayout event={event}>
      <form
        className="flex flex-col gap-8"
        noValidate
        onSubmit={booking.handleSubmit}
      >
        <form.AppForm>
          {stepId === StepId.Details ? (
            <FormMessage message={event.formMessage} />
          ) : null}
          <div className="flex flex-col gap-2">
            <BookingSteps
              current={stepIndex}
              labels={steps.map(({ label }) => label)}
            />
            {booking.isVerified ? (
              // On the page before there is a draft, and as tall, so screen readers announce the
              // text when it arrives and nothing below moves.
              <p
                className="text-muted-foreground min-h-4 text-xs text-pretty"
                role="status"
              >
                {booking.isDraftSaved ? DRAFT_SAVED : null}
              </p>
            ) : null}
          </div>
          <StepSlide
            className="flex flex-col gap-8"
            from={slideFrom}
            key={stepId}
          >
            {stepId === StepId.Details ? (
              <DetailsStep booking={booking} event={event} />
            ) : null}
            {part === undefined ? null : (
              <SectionStep
                answers={booking.answers}
                onBack={booking.goBack}
                part={part}
                step={stepIndex + 1}
              />
            )}
            {stepId === StepId.Teams ? (
              <TeamsStep
                error={booking.teamError}
                event={event}
                onBack={booking.goBack}
                onChange={booking.chooseTeams}
                step={stepIndex + 1}
                teamIds={booking.choices.teamIds}
              />
            ) : null}
            {stepId === StepId.Times ? (
              <TimesStep
                choices={booking.choices}
                event={event}
                localTimeZone={localTimeZone}
                noTimesHint={event.verifyEmail ? NO_TIMES_HINT : undefined}
                onBack={booking.goBack}
                step={stepIndex + 1}
              >
                <Button type="submit">Next</Button>
              </TimesStep>
            ) : null}
            {stepId === StepId.Review ? (
              <ReviewStep
                booking={booking}
                event={event}
                localTimeZone={localTimeZone}
              />
            ) : null}
          </StepSlide>
        </form.AppForm>
      </form>
    </BookingLayout>
  );
};
