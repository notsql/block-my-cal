import type { PublicEvent } from "@/components/booking/booking-types";
import { FormMessage } from "@/components/booking/form-message";

import { BookedMessage } from "./booked-message";
import { BookingLayout } from "./booking-layout";
import { BookingSteps } from "./booking-steps";
import { DetailsStep } from "./details-step";
import { StepId } from "./form-steps";
import { ReviewStep } from "./review-step";
import { SectionStep } from "./section-step";
import { TeamsStep } from "./teams-step";
import { TimesStep } from "./times-step";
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
  const { booked } = booking.submission;

  if (booked !== null) {
    return (
      <BookingLayout event={event}>
        <BookedMessage
          canChange={event.allowChanges !== false}
          email={booked.email}
          teamNames={event.teams
            .filter(({ id }) => booked.teamIds.includes(id))
            .map(({ name }) => name)}
          timeCount={booked.slotStarts.length}
        />
      </BookingLayout>
    );
  }

  return (
    <BookingLayout event={event}>
      <form
        className="flex flex-col gap-8"
        noValidate
        onSubmit={booking.handleSubmit}
      >
        <form.AppForm>
          {stepId === StepId.Details ? (
            <FormMessage message={event.formMessage ?? ""} />
          ) : null}
          <BookingSteps
            current={stepIndex}
            labels={steps.map(({ label }) => label)}
          />
          {stepId === StepId.Details ? (
            <DetailsStep booking={booking} event={event} />
          ) : null}
          {part === undefined ? null : (
            <SectionStep
              answers={booking.answers}
              key={stepId}
              onBack={booking.goBack}
              part={part}
              step={stepIndex + 1}
            />
          )}
          {stepId === StepId.Teams ? (
            <TeamsStep booking={booking} event={event} />
          ) : null}
          {stepId === StepId.Times ? (
            <TimesStep
              booking={booking}
              event={event}
              localTimeZone={localTimeZone}
            />
          ) : null}
          {stepId === StepId.Review ? (
            <ReviewStep
              booking={booking}
              event={event}
              localTimeZone={localTimeZone}
            />
          ) : null}
        </form.AppForm>
      </form>
    </BookingLayout>
  );
};
