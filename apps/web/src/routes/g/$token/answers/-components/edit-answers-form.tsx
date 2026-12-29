import type { FormItem } from "@bmc/models/form-item";
import type { FormEvent } from "react";

import { formSections, toFormAnswers } from "@/components/booking/form-answers";
import { QuestionFields } from "@/components/booking/question-fields";
import { SectionFields } from "@/components/booking/section-fields";
import { StepActions } from "@/components/booking/step-actions";
import { useAnswers } from "@/components/booking/use-answers";
import {
  FIRST_PROBLEM,
  useFocusRequest,
} from "@/components/booking/use-focus-request";

import type { GuestBooking } from "../../-components/guest-booking-types";
import { SaveButton } from "../../-components/save-button";
import { useSaveAnswers } from "./use-save-answers";

export const EditAnswersForm = ({
  booking,
  form,
  onClose,
  token,
}: {
  booking: GuestBooking;
  form: FormItem[];
  onClose: () => void;
  token: string;
}) => {
  const { details, sections } = formSections(form);
  const answers = useAnswers(form, booking.answers);
  const requestFocus = useFocusRequest();
  const save = useSaveAnswers(onClose);

  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();

    if (!answers.check(form)) {
      requestFocus(FIRST_PROBLEM);
      return;
    }

    save.mutate({ token, answers: toFormAnswers(form, answers.answers) });
  };

  return (
    <form className="flex flex-col gap-8" noValidate onSubmit={handleSubmit}>
      {details.length === 0 ? null : (
        <QuestionFields
          answers={answers.answers}
          errors={answers.errors}
          items={details}
          onChange={answers.change}
        />
      )}
      {sections.map((part) => (
        <div
          className="border-t pt-8 first:border-t-0 first:pt-0"
          key={part.section.id}
        >
          <SectionFields
            answers={answers}
            headingId={part.section.id}
            part={part}
          />
        </div>
      ))}
      <StepActions onBack={onClose}>
        <SaveButton isSaving={save.isPending} />
      </StepActions>
    </form>
  );
};
