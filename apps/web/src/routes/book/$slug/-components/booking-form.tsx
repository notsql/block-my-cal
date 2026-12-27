import type { SubmittedBooking } from "@bmc/models/guest";
import { Button } from "@bmc/ui/components/button";
import { FieldError, FieldGroup } from "@bmc/ui/components/field";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import type { PublicEvent } from "@/components/booking/booking-types";
import { TimesField } from "@/components/booking/choices-fields";
import {
  formSections,
  hasQuestions,
  toFormAnswers,
} from "@/components/booking/form-answers";
import { FormMessage } from "@/components/booking/form-message";
import { PickedBar } from "@/components/booking/picked-bar";
import { PrivacyNote } from "@/components/booking/privacy-note";
import { QuestionFields } from "@/components/booking/question-fields";
import { StepHeading } from "@/components/booking/step-heading";
import { TeamPicker } from "@/components/booking/team-picker";
import { useAnswers } from "@/components/booking/use-answers";
import { useChoices } from "@/components/booking/use-choices";
import {
  FIRST_PROBLEM,
  useFocusRequest,
} from "@/components/booking/use-focus-request";
import { FormAlert } from "@/components/form/form-alert";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { isRefusal } from "@/lib/is-refusal";
import { client, orpc } from "@/utils/orpc";
import { BookedMessage } from "./booked-message";
import { BookingLayout } from "./booking-layout";
import { BookingSteps } from "./booking-steps";
import { StepId, stepsOf } from "./form-steps";
import { SectionStep } from "./section-step";
import { StepActions } from "./step-actions";
import { useStep } from "./use-step";
import { COULD_NOT_SEND, VerifyStep } from "./verify-step";

const COULD_NOT_BOOK = "We couldn't book your times. Try again.";
const NO_TEAM = "Choose who you'd like to meet.";

const EMAIL_INPUT = 'input[name="email"]';

interface Booked {
  email: string;
  teamNames: string[];
  timeCount: number;
}

interface Verified {
  email: string;
  proof: string;
}

const detailsSchema = z.object({
  name: z.string().trim().min(1, "Enter your name"),
  email: z.email("Enter an email address like name@example.com"),
});

const isSameAddress = (one: string, other: string): boolean =>
  one.toLowerCase() === other.toLowerCase();

export const BookingForm = ({
  event,
  localTimeZone,
}: {
  event: PublicEvent;
  localTimeZone: string;
}) => {
  // Started straight away, so the times load while the guest types their details.
  const choices = useChoices(event);
  const formItems = event.form ?? [];
  const verifiesEmail = event.verifyEmail === true;
  const { details, sections } = formSections(formItems);
  const answers = useAnswers(formItems);
  const steps = stepsOf(event, sections);
  const requestFocus = useFocusRequest();
  const { goBack, goNext, goToDetails, stepId } = useStep(
    steps.map(({ id }) => id),
    requestFocus
  );
  const [teamError, setTeamError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [booked, setBooked] = useState<Booked | null>(null);
  // The address a code was sent to, while the guest is asked for it.
  const [codeEmail, setCodeEmail] = useState<string | null>(null);
  const [verified, setVerified] = useState<Verified | null>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const stepIndex = steps.findIndex(({ id }) => id === stepId);
  const part = steps[stepIndex]?.part;

  const submit = useMutation(orpc.guestBooking.submit.mutationOptions());

  // The organiser has changed the event since it was loaded.
  const refetchEvent = async () => {
    await queryClient.invalidateQueries({
      queryKey: orpc.event.getPublic.key({ input: { slug: event.publicSlug } }),
    });
  };

  const proofFor = (email: string): string | undefined =>
    verified !== null && isSameAddress(verified.email, email)
      ? verified.proof
      : undefined;

  const form = useAppForm({
    defaultValues: { name: "", email: "" },
    validators: { onSubmit: detailsSchema },
    onSubmitMeta: { answered: true, book: false },
    onSubmit: async ({ value, meta }) => {
      const email = value.email.trim();

      if (meta.book) {
        await book(value.name.trim(), email);
        return;
      }

      if (!meta.answered) {
        requestFocus(FIRST_PROBLEM);
        return;
      }

      if (verifiesEmail && proofFor(email) === undefined) {
        await askForCode(email);
        return;
      }

      goNext();
    },
    onSubmitInvalid: () => {
      if (hasQuestions(formItems) || verifiesEmail) {
        requestFocus(FIRST_PROBLEM);
      }
    },
  });

  const setEmailError = (message: string | null) => {
    form.setFieldMeta("email", (fieldMeta) => ({
      ...fieldMeta,
      errorMap: {
        ...fieldMeta.errorMap,
        onSubmit: message === null ? undefined : { message },
      },
    }));
  };

  // The email is the thing to change: back to it, with the reason beside it.
  const refuseEmail = (message: string) => {
    setEmailError(message);
    setCodeEmail(null);
    goToDetails(EMAIL_INPUT);
  };

  const askForCode = async (email: string) => {
    try {
      await client.guestBooking.sendCode({ slug: event.publicSlug, email });
      // The address may have been edited while the code was on its way.
      form.setFieldValue("email", email);
      setCodeEmail(email);
    } catch (error) {
      const message = errorMessage(error, COULD_NOT_SEND);

      if (isRefusal(error, "FORBIDDEN")) {
        refuseEmail(message);
        return;
      }

      setCodeError(message);

      if (isRefusal(error, "BAD_REQUEST")) {
        await refetchEvent();
      }
    }
  };

  const book = async (name: string, email: string) => {
    setSubmitError(null);

    try {
      // An older API does not send the token.
      const { token }: Partial<SubmittedBooking> = await submit.mutateAsync({
        slug: event.publicSlug,
        name,
        email,
        teamIds: choices.teamIds,
        slotStarts: choices.chosen,
        answers: toFormAnswers(formItems, answers.answers),
        proof: proofFor(email),
      });

      if (token !== undefined) {
        toast.success("Booked. We've emailed you a link to this page.");
        await navigate({
          to: "/g/$token",
          params: { token },
          replace: true,
        });
        return;
      }

      setBooked({
        email,
        teamNames: event.teams
          .filter(({ id }) => choices.teamIds.includes(id))
          .map(({ name: teamName }) => teamName),
        timeCount: choices.chosen.length,
      });
    } catch (error) {
      const message = errorMessage(error, COULD_NOT_BOOK);

      if (isRefusal(error, "CONFLICT")) {
        refuseEmail(message);
        return;
      }

      if (isRefusal(error, "FORBIDDEN")) {
        setVerified(null);
        refuseEmail(message);
        // The event may only now ask for a verified address.
        await refetchEvent();
        return;
      }

      setSubmitError(message);

      if (isRefusal(error, "BAD_REQUEST")) {
        await refetchEvent();
      }
    }
  };

  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();

    if (stepId === StepId.Details) {
      setCodeError(null);

      // A refusal of the answers is out of date once they have been looked at again.
      if (details.length > 0) {
        setSubmitError(null);
      }

      // The same address can be verified again after the server refused it.
      if (verifiesEmail) {
        setEmailError(null);
      }

      form.handleSubmit({ answered: answers.check(details), book: false });
      return;
    }

    if (part !== undefined) {
      if (!answers.check(part.questions)) {
        requestFocus(FIRST_PROBLEM);
        return;
      }

      setSubmitError(null);
      goNext();
      return;
    }

    if (stepId === StepId.Teams) {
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

    form.handleSubmit({ answered: true, book: true });
  };

  const chooseTeams = (teamIds: string[]) => {
    setTeamError(null);
    choices.chooseTeams(teamIds);
  };

  if (booked !== null) {
    return (
      <BookingLayout event={event}>
        <BookedMessage
          email={booked.email}
          teamNames={booked.teamNames}
          timeCount={booked.timeCount}
        />
      </BookingLayout>
    );
  }

  const shownZone = choices.inEventZone ? event.timeZone : localTimeZone;

  const progress = (
    <BookingSteps
      current={stepIndex}
      labels={steps.map(({ label }) => label)}
    />
  );

  if (codeEmail !== null) {
    return (
      <BookingLayout event={event}>
        <div className="flex flex-col gap-8">
          {progress}
          <VerifyStep
            email={codeEmail}
            onAlreadyBooked={refuseEmail}
            onChangeEmail={() => {
              setCodeEmail(null);
              goToDetails(EMAIL_INPUT);
            }}
            onVerified={(proof) => {
              setVerified({ email: codeEmail, proof });
              setCodeEmail(null);
              goNext();
            }}
            slug={event.publicSlug}
          />
        </div>
      </BookingLayout>
    );
  }

  return (
    <BookingLayout event={event}>
      <form className="flex flex-col gap-8" noValidate onSubmit={handleSubmit}>
        <form.AppForm>
          {stepId === StepId.Details ? (
            <FormMessage message={event.formMessage ?? ""} />
          ) : null}
          {progress}

          {stepId === StepId.Details ? (
            <section
              aria-labelledby="details-heading"
              className="flex flex-col gap-6"
            >
              <div className="flex flex-col gap-1">
                <StepHeading focusable id="details-heading" step={1}>
                  Your details
                </StepHeading>
                <p className="text-muted-foreground text-sm">
                  We email you a link to your booking, so you can change it
                  later.
                </p>
              </div>
              <FieldGroup className="gap-4 sm:grid sm:grid-cols-2">
                <form.AppField name="name">
                  {(field) => (
                    <field.TextField autoComplete="name" isLarge label="Name" />
                  )}
                </form.AppField>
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
              </FieldGroup>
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
                hasQuestions={hasQuestions(formItems)}
              />
              <FormAlert message={codeError} />
              <StepActions>
                {verifiesEmail ? (
                  <form.SubmitButton
                    label="Next"
                    pendingLabel="Sending code…"
                  />
                ) : (
                  <Button type="submit">Next</Button>
                )}
              </StepActions>
            </section>
          ) : null}

          {part === undefined ? null : (
            <SectionStep
              answers={answers}
              key={stepId}
              onBack={goBack}
              part={part}
              step={stepIndex + 1}
            />
          )}

          {stepId === StepId.Teams ? (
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

          {stepId === StepId.Times ? (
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
    </BookingLayout>
  );
};
