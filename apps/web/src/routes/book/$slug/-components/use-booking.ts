import type { FormItem } from "@bmc/models/form-item";
import { useStore } from "@tanstack/react-form";
import type { FormEvent } from "react";
import { useState } from "react";

import type { PublicEvent } from "@/components/booking/booking-types";
import {
  formSections,
  hasQuestions,
  toFormAnswers,
} from "@/components/booking/form-answers";
import { NO_TEAM } from "@/components/booking/no-team";
import { useAnswers } from "@/components/booking/use-answers";
import { useChoices } from "@/components/booking/use-choices";
import {
  FIRST_PROBLEM,
  useFocusRequest,
} from "@/components/booking/use-focus-request";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { isRefusal } from "@/lib/is-refusal";

import { COULD_NOT_SEND } from "./booking-copy";
import { detailsSchema, emailRule, NO_DETAILS } from "./booking-details";
import { DRAFT_OFFER_ID } from "./draft-offer";
import { firstUnfinishedStep } from "./first-unfinished-step";
import { STEP_HEADING, StepId, stepsOf } from "./form-steps";
import { useAutosave } from "./use-autosave";
import { isSameAddress, useEmailCode } from "./use-email-code";
import { useRefetchEvent } from "./use-refetch-event";
import { useStep } from "./use-step";
import { useSubmitBooking } from "./use-submit-booking";

const EMAIL_INPUT = 'input[name="email"]';
const CODE_INPUT = 'input[name="code"]';
// What a verified email opens: only one of the two is there.
const AFTER_CODE = `#${DRAFT_OFFER_ID}, input[name="name"]`;

// Everything a guest gives through the open link, and the way from one step to the next.
export const useBooking = (event: PublicEvent) => {
  // Started straight away, so the times load while the guest types their details.
  const choices = useChoices(event);
  const formItems = event.form;
  const verifiesEmail = event.verifyEmail;
  const { details, sections } = formSections(formItems);
  const answers = useAnswers(formItems);
  const formAnswers = toFormAnswers(formItems, answers.answers);
  const steps = stepsOf(event, sections);
  const requestFocus = useFocusRequest();
  const refetchEvent = useRefetchEvent(event.publicSlug);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const emailCode = useEmailCode(event.publicSlug);

  // What is said on a step is out of date once the guest has left it.
  const clearNews = () => {
    setTeamError(null);
    setDetailsError(null);
    submission.clearError();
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
        autosave.stop();
        const isBooked = await submission.book({
          slug: event.publicSlug,
          name: value.name.trim(),
          email,
          teamIds: choices.teamIds,
          slotStarts: choices.chosen,
          answers: formAnswers,
          proof: emailCode.addressOf(email).proof,
        });

        if (!isBooked) {
          autosave.resume();
        }

        return;
      }

      if (!meta.answered) {
        requestFocus(FIRST_PROBLEM);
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
  const address = emailCode.addressOf(typed.email);
  // The event may have stopped verifying emails for a while, and the email been edited then.
  const isLocked =
    verifiesEmail &&
    emailCode.locked !== null &&
    isSameAddress(emailCode.locked, typed.email);
  const isVerified = isLocked && address.proof !== undefined;
  const askedEmail = isLocked && !isVerified ? emailCode.locked : null;
  const offeredDraft = isVerified ? address.draft : null;
  // Where codes are asked for, the email comes before everything else.
  const isUnlocked = !verifiesEmail || (isVerified && offeredDraft === null);

  const autosave = useAutosave({
    draft: {
      answers: formAnswers,
      name: typed.name.trim(),
      slotStarts: [...choices.picked].sort().map((start) => new Date(start)),
      teamIds: choices.teamIds,
    },
    email: typed.email.trim(),
    // An only team is chosen for the guest.
    isFilledIn:
      typed.name.trim() !== "" ||
      formAnswers.length > 0 ||
      choices.picked.size > 0 ||
      (event.teams.length > 1 && choices.teamIds.length > 0),
    onSaved: emailCode.settle,
    proof: verifiesEmail && isUnlocked ? address.proof : undefined,
    slug: event.publicSlug,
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
    emailCode.unlock();
    setEmailError(message);
    goTo(StepId.Details, EMAIL_INPUT);
  };

  // It may have been edited while an answer was on its way.
  const isStillTyped = (email: string): boolean =>
    isSameAddress(form.getFieldValue("email"), email);

  const explainUnsent = async (error: unknown) => {
    const message = errorMessage(error, COULD_NOT_SEND);

    if (isRefusal(error, "FORBIDDEN") || isRefusal(error, "CONFLICT")) {
      refuseEmail(message);
      return;
    }

    setDetailsError(message);
    // It was disabled while the code was being sent, which takes the keyboard from it.
    requestFocus(EMAIL_INPUT);

    if (isRefusal(error, "BAD_REQUEST")) {
      await refetchEvent();
    }
  };

  const askForCode = async (email: string) => {
    setIsSending(true);

    try {
      await emailCode.send(email);
      setIsSending(false);

      if (isStillTyped(email)) {
        emailCode.lock(email);
      }
    } catch (error) {
      setIsSending(false);

      if (isStillTyped(email)) {
        await explainUnsent(error);
      }
    }
  };

  const continueDraft = () => {
    if (offeredDraft === null) {
      return;
    }

    const name = offeredDraft.name || typed.name;
    const filled = {
      answers: answers.replace(offeredDraft.answers),
      name,
      teamIds: choices.restore(offeredDraft),
    };
    form.setFieldValue("name", name);
    emailCode.settle(typed.email);
    // As it is on the page, without what the event no longer asks: only a change is saved.
    autosave.markLoaded({
      draft: {
        answers: toFormAnswers(formItems, filled.answers),
        name: offeredDraft.name.trim(),
        slotStarts: offeredDraft.slotStarts,
        teamIds: filled.teamIds,
      },
      email: typed.email,
    });
    goTo(firstUnfinishedStep(steps, details, filled));
  };

  const startNew = () => {
    emailCode.settle(typed.email);
    requestFocus(AFTER_CODE);
  };

  const changeEmail = () => {
    emailCode.unlock();
    setDetailsError(null);
    requestFocus(EMAIL_INPUT);
  };

  const submission = useSubmitBooking({
    onUnproven: emailCode.forgetProof,
    refetchEvent,
    refuseEmail,
  });

  const submitEmail = () => {
    if (askedEmail !== null) {
      requestFocus(CODE_INPUT);
      return;
    }

    if (offeredDraft !== null) {
      requestFocus(`#${DRAFT_OFFER_ID}`);
      return;
    }

    if (isSending) {
      return;
    }

    const email = typed.email.trim();
    const problem = emailRule.safeParse(email).error?.issues[0];
    setDetailsError(null);
    setEmailError(problem?.message ?? null);

    if (problem !== undefined) {
      requestFocus(EMAIL_INPUT);
      return;
    }

    // Verified earlier on this page, so there is nothing to prove again.
    if (emailCode.addressOf(email).proof !== undefined) {
      emailCode.lock(email);
      requestFocus(AFTER_CODE);
      return;
    }

    askForCode(email);
  };

  const submitDetails = () => {
    if (!isUnlocked) {
      submitEmail();
      return;
    }

    setDetailsError(null);

    // The server may have refused it before.
    if (verifiesEmail) {
      setEmailError(null);
    }

    form.handleSubmit({ answered: answers.check(details), book: false });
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
    askedEmail,
    changeEmail,
    chooseTeams: (teamIds: string[]) => {
      setTeamError(null);
      choices.chooseTeams(teamIds);
    },
    choices,
    continueDraft,
    details,
    detailsError,
    emailCode,
    focusAfterCode: (email: string) => {
      if (isStillTyped(email)) {
        requestFocus(AFTER_CODE);
      }
    },
    form,
    formItems,
    goBack,
    goTo,
    handleSubmit,
    isDraftSaved: autosave.isSaved,
    isSending,
    isUnlocked,
    isVerified,
    offeredDraft,
    part,
    refuseCode: (email: string, message: string) => {
      if (isStillTyped(email)) {
        refuseEmail(message);
      }
    },
    startNew,
    stepId,
    stepIndex,
    steps,
    submission,
    teamError,
    typed,
  };
};

export type Booking = ReturnType<typeof useBooking>;
