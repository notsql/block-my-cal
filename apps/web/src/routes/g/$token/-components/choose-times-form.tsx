import { GuestStatus } from "@bmc/models/guest";
import { Separator } from "@bmc/ui/components/separator";
import type { FormEvent } from "react";
import { Fragment } from "react";

import type { PublicEvent } from "@/components/booking/booking-types";
import { ChoicesFields } from "@/components/booking/choices-fields";
import {
  formSections,
  hasQuestions,
  toFormAnswers,
} from "@/components/booking/form-answers";
import { PickedBar } from "@/components/booking/picked-bar";
import { QuestionFields } from "@/components/booking/question-fields";
import { SectionFields } from "@/components/booking/section-fields";
import { StepHeading } from "@/components/booking/step-heading";
import { useAnswers } from "@/components/booking/use-answers";
import { useChoices } from "@/components/booking/use-choices";
import {
  FIRST_PROBLEM,
  useFocusRequest,
} from "@/components/booking/use-focus-request";
import { useAppForm } from "@/components/form/use-app-form";
import { nameSchema } from "@/lib/name-schema";

import type { GuestBooking } from "./guest-booking-types";
import { SaveButton } from "./save-button";
import { useSaveChoices } from "./use-save-choices";

const NAME_INPUT = 'input[name="name"]';

// Every step on one page: the teams and times, after the form for a guest who has yet to fill
// it in.
export const ChooseTimesForm = ({
  booking,
  event,
  localTimeZone,
  token,
}: {
  booking: GuestBooking;
  event: PublicEvent;
  localTimeZone: string;
  token: string;
}) => {
  const choices = useChoices(event, booking, token);
  const formItems = booking.status === GuestStatus.Invited ? event.form : [];
  const asksQuestions = hasQuestions(formItems);
  const { details, sections } = formSections(formItems);
  const answers = useAnswers(formItems, booking.answers);
  const requestFocus = useFocusRequest();
  const save = useSaveChoices({ givesAnswers: asksQuestions });

  // A guest invited by email alone gives their name with their first choices.
  const needsName = booking.name === "";
  const form = useAppForm({
    defaultValues: { name: "" },
    validators: { onSubmit: needsName ? nameSchema : undefined },
    onSubmitMeta: { answered: true },
    onSubmit: ({ value, meta }) => {
      if (!meta.answered) {
        requestFocus(FIRST_PROBLEM);
        return;
      }

      if (!choices.hasTimes()) {
        return;
      }

      save.mutate({
        token,
        teamIds: choices.teamIds,
        slotStarts: choices.chosen,
        ...(needsName ? { name: value.name.trim() } : {}),
        ...(asksQuestions
          ? { answers: toFormAnswers(formItems, answers.answers) }
          : {}),
      });
    },
    // The name may sit screens above the button that was pressed.
    onSubmitInvalid: () => {
      document.querySelector<HTMLElement>(NAME_INPUT)?.focus();
    },
  });

  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    form.handleSubmit({ answered: answers.check(formItems) });
  };

  const hasDetails = needsName || details.length > 0;
  const firstSection = hasDetails ? 2 : 1;
  const teamsStep = firstSection + sections.length;
  const timesStep = event.teams.length > 1 ? teamsStep + 1 : teamsStep;

  return (
    <form className="flex flex-col gap-8" noValidate onSubmit={handleSubmit}>
      {hasDetails ? (
        <>
          <section
            aria-labelledby="details-heading"
            className="flex flex-col gap-6"
          >
            <StepHeading id="details-heading" step={1}>
              Your details
            </StepHeading>
            {needsName ? (
              <form.AppField name="name">
                {(field) => (
                  <field.TextField
                    autoComplete="name"
                    isLarge
                    label="Your name"
                  />
                )}
              </form.AppField>
            ) : null}
            {details.length === 0 ? null : (
              <QuestionFields
                answers={answers.answers}
                errors={answers.errors}
                items={details}
                onChange={answers.change}
              />
            )}
          </section>
          <Separator />
        </>
      ) : null}
      {sections.map((part, index) => (
        <Fragment key={part.section.id}>
          <SectionFields
            answers={answers}
            headingId={part.section.id}
            part={part}
            step={firstSection + index}
          />
          <Separator />
        </Fragment>
      ))}
      <ChoicesFields
        choices={choices}
        event={event}
        localTimeZone={localTimeZone}
        teamsStep={teamsStep}
        timesStep={timesStep === 1 ? undefined : timesStep}
      />
      <PickedBar
        chosen={choices.chosen}
        onClear={choices.clearPicked}
        timeZone={choices.inEventZone ? event.timeZone : localTimeZone}
      >
        <SaveButton
          isSaving={save.isPending}
          label={asksQuestions ? "Save changes" : "Save times"}
        />
      </PickedBar>
    </form>
  );
};
