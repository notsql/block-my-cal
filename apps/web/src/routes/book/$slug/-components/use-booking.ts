import type { FormItem } from "@bmc/models/form-item";
import type { GuestDraft } from "@bmc/models/guest";
import { useStore } from "@tanstack/react-form";
import type { FormEvent } from "react";
import { useState } from "react";

import type { PublicEvent } from "@/components/booking/booking-types";
import type { Answers } from "@/components/booking/form-answers";
import {
  formSections,
  hasQuestions,
  toFormAnswers,
} from "@/components/booking/form-answers";
import { useAnswers } from "@/components/booking/use-answers";
import { useChoices } from "@/components/booking/use-choices";
import {
  FIRST_PROBLEM,
  useFocusRequest,
} from "@/components/booking/use-focus-request";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { isRefusal } from "@/lib/is-refusal";

import { COULD_NOT_SEND, NO_DRAFT, NO_TEAM } from "./booking-copy";
import { detailsSchema, NO_DETAILS } from "./booking-details";
import { DRAFT_OFFER_ID } from "./draft-offer";
import { firstUnfinishedStep } from "./first-unfinished-step";
import { STEP_HEADING, StepId, stepsOf } from "./form-steps";
import type { VerifiedCode } from "./use-email-code";
import { CodePurpose, isSameAddress, useEmailCode } from "./use-email-code";
import { useRefetchEvent } from "./use-refetch-event";
import { useSaveDraft } from "./use-save-draft";
import { useStep } from "./use-step";
import { useSubmitBooking } from "./use-submit-booking";

const EMAIL_INPUT = 'input[name="email"]';
const CODE_INPUT = 'input[name="code"]';

// Everything a guest gives through the open link, and the way from one step to the next.
export const useBooking = (event: PublicEvent) => {
  // Started straight away, so the times load while the guest types their details.
  const choices = useChoices(event);
  const formItems = event.form ?? [];
  const verifiesEmail = event.verifyEmail === true;
  const { details, sections } = formSections(formItems);
  const answers = useAnswers(formItems);
  const steps = stepsOf(event, sections);
  const requestFocus = useFocusRequest();
  const refetchEvent = useRefetchEvent(event.publicSlug);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [finderError, setFinderError] = useState<string | null>(null);
  // A draft that came back to a guest who has typed something else.
  const [offeredDraft, setOfferedDraft] = useState<GuestDraft | null>(null);

  // What is said on a step is out of date once the guest has left it.
  const clearNews = () => {
    emailCode.close();
    setTeamError(null);
    setDetailsError(null);
    setFinderError(null);
    setOfferedDraft(null);
    submission.clearError();
    saving.clearError();
  };

  const { goBack, goNext, goTo, stepId } = useStep(
    steps.map(({ id }) => id),
    requestFocus,
    clearNews
  );
  const stepIndex = steps.findIndex(({ id }) => id === stepId);
  const part = steps[stepIndex]?.part;

  const form = useAppForm({
    defaultValues: NO_DETAILS,
    validators: { onSubmit: detailsSchema },
    onSubmitMeta: { answered: true, book: false },
    onSubmit: async ({ value, meta }) => {
      const email = value.email.trim();

      if (meta.book) {
        await submission.book({
          slug: event.publicSlug,
          name: value.name.trim(),
          email,
          teamIds: choices.teamIds,
          slotStarts: choices.chosen,
          answers: toFormAnswers(formItems, answers.answers),
          proof: emailCode.proofFor(email),
        });
        return;
      }

      if (!meta.answered) {
        requestFocus(FIRST_PROBLEM);
        return;
      }

      if (verifiesEmail && emailCode.proofFor(email) === undefined) {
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
  const typed = useStore(form.store, ({ values }) => values);
  const given = {
    answers: answers.answers,
    name: typed.name,
    teamIds: choices.teamIds,
  };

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
    goTo(StepId.Details, EMAIL_INPUT);
  };

  const explainUnsent = async (
    error: unknown,
    say: (message: string) => void
  ) => {
    const message = errorMessage(error, COULD_NOT_SEND);

    if (isRefusal(error, "FORBIDDEN")) {
      refuseEmail(message);
      return;
    }

    say(message);

    if (isRefusal(error, "BAD_REQUEST")) {
      await refetchEvent();
    }
  };

  const askForCode = async (email: string) => {
    const request = { email, purpose: CodePurpose.Book };

    try {
      await emailCode.send(request);

      // It may have been edited while the code was on its way.
      if (isSameAddress(form.getFieldValue("email"), email)) {
        emailCode.open(request);
      }
    } catch (error) {
      await explainUnsent(error, setDetailsError);
    }
  };

  // On from the details, once they have been looked at again. Answers only just filled in are
  // given, as they are not in place yet.
  const leaveDetails = (filled?: Answers) => {
    form.handleSubmit({
      answered: answers.check(details, filled),
      book: false,
    });
  };

  const fillIn = (draft: GuestDraft, name: string) => {
    form.setFieldValue("name", name);

    return {
      answers: answers.replace(draft.answers),
      name,
      teamIds: choices.restore(draft),
    };
  };

  const continueDraft = ({ draft, email }: VerifiedCode) => {
    if (draft === null) {
      setFinderError(NO_DRAFT);
      return;
    }

    const filled = fillIn(draft, draft.name || typed.name);
    form.setFieldValue("email", email);
    setEmailError(null);
    goTo(firstUnfinishedStep(steps, details, filled));
  };

  // Whether there is nothing but a name and email for a draft to replace.
  const isUntouched = () =>
    toFormAnswers(formItems, answers.answers).length === 0 &&
    choices.picked.size === 0 &&
    (event.teams.length <= 1 || choices.teamIds.length === 0);

  const continueBooking = ({ draft, email }: VerifiedCode) => {
    // The code was for the address before; the one there now needs its own.
    if (!isSameAddress(typed.email, email)) {
      return;
    }

    if (draft === null) {
      leaveDetails();
      return;
    }

    if (isUntouched()) {
      leaveDetails(fillIn(draft, typed.name || draft.name).answers);
      return;
    }

    setOfferedDraft(draft);
    requestFocus(`#${DRAFT_OFFER_ID}`);
  };

  const emailCode = useEmailCode(event.publicSlug, (verified) => {
    if (verified.purpose === CodePurpose.SaveDraft) {
      saving.save();
      return;
    }

    if (verified.purpose === CodePurpose.ContinueDraft) {
      continueDraft(verified);
      return;
    }

    continueBooking(verified);
  });

  const submission = useSubmitBooking({
    onUnproven: emailCode.forgetProof,
    refetchEvent,
    refuseEmail,
  });

  const saving = useSaveDraft({
    draft: {
      answers: toFormAnswers(formItems, answers.answers),
      name: typed.name.trim(),
      slotStarts: [...choices.picked].sort().map((start) => new Date(start)),
      teamIds: choices.teamIds,
    },
    email: typed.email.trim(),
    emailCode,
    explainUnsent,
    refetchEvent,
    refuseEmail,
    slug: event.publicSlug,
  });

  // A code or draft already on the way out of the details is dealt with first.
  const waitsForGuest = (): boolean => {
    if (emailCode.request?.purpose === CodePurpose.Book) {
      requestFocus(CODE_INPUT);
      return true;
    }

    if (offeredDraft !== null) {
      requestFocus(`#${DRAFT_OFFER_ID}`);
      return true;
    }

    return false;
  };

  const submitDetails = () => {
    if (waitsForGuest()) {
      return;
    }

    setDetailsError(null);

    // The same address can be verified again after the server refused it.
    if (verifiesEmail) {
      setEmailError(null);
    }

    leaveDetails();
  };

  const submitSection = (questions: FormItem[]) => {
    if (!answers.check(questions)) {
      requestFocus(FIRST_PROBLEM);
      return;
    }

    goNext();
  };

  const submitTeams = () => {
    if (choices.teamIds.length === 0) {
      setTeamError(NO_TEAM);
      return;
    }

    goNext();
  };

  // The organiser may have changed the event since a step was passed, or its times been taken.
  const submitReview = () => {
    const unfinished = firstUnfinishedStep(steps, details, given);

    if (unfinished === StepId.Teams) {
      goTo(unfinished);
      setTeamError(NO_TEAM);
      return;
    }

    if (unfinished !== StepId.Times) {
      goTo(unfinished, FIRST_PROBLEM);
      answers.check(
        steps.find(({ id }) => id === unfinished)?.part?.questions ?? details
      );
      return;
    }

    if (!choices.hasTimes()) {
      goTo(StepId.Times, STEP_HEADING);
      return;
    }

    form.handleSubmit({ answered: true, book: true });
  };

  const submitTimes = () => {
    if (choices.hasTimes()) {
      goNext();
    }
  };

  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();

    if (part !== undefined) {
      submitSection(part.questions);
      return;
    }

    switch (stepId) {
      case StepId.Details:
        submitDetails();
        break;
      case StepId.Teams:
        submitTeams();
        break;
      case StepId.Times:
        submitTimes();
        break;
      default:
        submitReview();
    }
  };

  return {
    answers,
    changeEmail: () => {
      // The code, and any draft it brought back, were for the address before.
      if (emailCode.request?.purpose === CodePurpose.Book) {
        emailCode.close();
      }

      setOfferedDraft(null);
    },
    chooseTeams: (teamIds: string[]) => {
      setTeamError(null);
      choices.chooseTeams(teamIds);
    },
    choices,
    details,
    detailsError,
    emailCode,
    finderError,
    form,
    formItems,
    goBack,
    goTo,
    handleSubmit,
    keepTyped: () => {
      setOfferedDraft(null);
      leaveDetails();
    },
    offeredDraft,
    part,
    refuseEmail,
    saveDraft: () => {
      if (emailCode.request?.purpose === CodePurpose.SaveDraft) {
        requestFocus(CODE_INPUT);
        return;
      }

      saving.save();
    },
    saving,
    setFinderError,
    stepId,
    stepIndex,
    steps,
    submission,
    teamError,
    takeDraft: () => {
      if (offeredDraft === null) {
        return;
      }

      setOfferedDraft(null);
      leaveDetails(
        fillIn(offeredDraft, offeredDraft.name || typed.name).answers
      );
    },
    typed,
  };
};

export type Booking = ReturnType<typeof useBooking>;
