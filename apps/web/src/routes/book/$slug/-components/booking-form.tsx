import { Button } from "@bmc/ui/components/button";
import { FieldError, FieldGroup } from "@bmc/ui/components/field";
import { ORPCError } from "@orpc/client";
import { useMutation } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import type { PublicEvent } from "@/components/booking/booking-types";
import { TimesField } from "@/components/booking/choices-fields";
import { PickedBar } from "@/components/booking/picked-bar";
import { PrivacyNote } from "@/components/booking/privacy-note";
import { StepHeading } from "@/components/booking/step-heading";
import { TeamPicker } from "@/components/booking/team-picker";
import { useChoices } from "@/components/booking/use-choices";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";
import { BookedMessage } from "./booked-message";
import { BookingSteps } from "./booking-steps";
import { StepActions } from "./step-actions";

const COULD_NOT_BOOK = "We couldn't book your times. Try again.";
const NO_TEAM = "Choose who you'd like to meet.";

const Step = {
  Details: "details",
  Teams: "teams",
  Times: "times",
} as const;
type Step = (typeof Step)[keyof typeof Step];

const STEP_LABEL: Record<Step, string> = {
  [Step.Details]: "Details",
  [Step.Teams]: "Who",
  [Step.Times]: "Times",
};

// Where focus lands on arriving at each step.
const STEP_HEADING: Record<Step, string> = {
  [Step.Details]: "#details-heading",
  [Step.Teams]: "#teams-heading",
  [Step.Times]: "#times-heading",
};

const EMAIL_INPUT = 'input[name="email"]';

interface Booked {
  email: string;
  teamNames: string[];
  timeCount: number;
}

const detailsSchema = z.object({
  name: z.string().trim().min(1, "Enter your name"),
  email: z.email("Enter an email address like name@example.com"),
});

// Who to meet is asked only when there is a choice: one team, or none (All), is chosen for them.
const stepsOf = (event: PublicEvent): Step[] =>
  event.teams.length > 1
    ? [Step.Details, Step.Teams, Step.Times]
    : [Step.Details, Step.Times];

export const BookingForm = ({
  event,
  localTimeZone,
}: {
  event: PublicEvent;
  localTimeZone: string;
}) => {
  // Started straight away, so the times load while the guest types their details.
  const choices = useChoices(event);
  const steps = stepsOf(event);
  const [stepIndex, setStepIndex] = useState(0);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [booked, setBooked] = useState<Booked | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // Set on a move between steps; the first render leaves focus where the page put it.
  const [focusOnArrival, setFocusOnArrival] = useState<string | null>(null);

  const step = steps[stepIndex] ?? Step.Details;

  const submit = useMutation(orpc.guestBooking.submit.mutationOptions());

  const goTo = (index: number, focus?: string) => {
    const target = steps[index] ?? Step.Details;
    setFocusOnArrival(focus ?? STEP_HEADING[target]);
    setStepIndex(index);
  };

  const goBack = () => {
    goTo(stepIndex - 1);
  };

  const goNext = () => {
    goTo(stepIndex + 1);
  };

  useEffect(() => {
    if (focusOnArrival === null) {
      return;
    }

    formRef.current?.querySelector<HTMLElement>(focusOnArrival)?.focus();
    setFocusOnArrival(null);
  }, [focusOnArrival]);

  const form = useAppForm({
    defaultValues: { name: "", email: "" },
    validators: { onSubmit: detailsSchema },
    onSubmitMeta: { book: false },
    onSubmit: async ({ value, formApi, meta }) => {
      if (!meta.book) {
        goNext();
        return;
      }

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

        // The email is the thing to change: back to it, with the reason beside it.
        if (error instanceof ORPCError && error.code === "CONFLICT") {
          formApi.setFieldMeta("email", (fieldMeta) => ({
            ...fieldMeta,
            errorMap: { ...fieldMeta.errorMap, onSubmit: { message } },
          }));
          goTo(0, EMAIL_INPUT);
          return;
        }

        setSubmitError(message);
      }
    },
  });

  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();

    if (step === Step.Details) {
      form.handleSubmit({ book: false });
      return;
    }

    if (step === Step.Teams) {
      if (choices.teamIds.length === 0) {
        setTeamError(NO_TEAM);
        return;
      }

      goNext();
      return;
    }

    if (!choices.hasTimes()) {
      return;
    }

    form.handleSubmit({ book: true });
  };

  const chooseTeams = (teamIds: string[]) => {
    setTeamError(null);
    choices.chooseTeams(teamIds);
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
    <form
      className="flex flex-col gap-8"
      noValidate
      onSubmit={handleSubmit}
      ref={formRef}
    >
      <form.AppForm>
        <BookingSteps
          current={stepIndex}
          labels={steps.map((each) => STEP_LABEL[each])}
        />

        {step === Step.Details ? (
          <section
            aria-labelledby="details-heading"
            className="flex flex-col gap-6"
          >
            <div className="flex flex-col gap-1">
              <StepHeading focusable id="details-heading" step={1}>
                Your details
              </StepHeading>
              <p className="text-muted-foreground text-sm">
                We email you a link to your booking, so you can change it later.
              </p>
            </div>
            <FieldGroup className="gap-4 sm:grid sm:grid-cols-2">
              <form.AppField name="name">
                {(field) => (
                  <field.TextField autoComplete="name" label="Name" />
                )}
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
            <PrivacyNote eventName={event.name} />
            <StepActions>
              <Button type="submit">Next</Button>
            </StepActions>
          </section>
        ) : null}

        {step === Step.Teams ? (
          <div className="flex flex-col gap-6">
            <TeamPicker
              maxTeams={event.maxTeams}
              onChange={chooseTeams}
              step={stepIndex + 1}
              teamIds={choices.teamIds}
              teams={event.teams}
            />
            {teamError === null ? null : <FieldError>{teamError}</FieldError>}
            <StepActions onBack={goBack}>
              <Button type="submit">Next</Button>
            </StepActions>
          </div>
        ) : null}

        {step === Step.Times ? (
          <>
            <TimesField
              choices={choices}
              event={event}
              localTimeZone={localTimeZone}
              step={stepIndex + 1}
            />
            {submitError === null ? null : (
              <FieldError>{submitError}</FieldError>
            )}
            <PickedBar
              chosen={choices.chosen}
              onClear={choices.clearPicked}
              timeZone={shownZone}
            >
              <Button onClick={goBack} type="button" variant="outline">
                Back
              </Button>
              <form.SubmitButton label="Book" pendingLabel="Booking…" />
            </PickedBar>
          </>
        ) : null}
      </form.AppForm>
    </form>
  );
};
