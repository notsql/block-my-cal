import type { FormItem } from "@bmc/models/form-item";

import { formSections } from "@/components/booking/form-answers";
import { ReviewAnswers } from "@/components/booking/review-answers";
import { ReviewPart } from "@/components/booking/review-part";

import type { GuestBooking } from "../../-components/guest-booking-types";
import { storedAnswers } from "../../-components/stored-answers";

const LIST_CLASS = "flex flex-col gap-3 text-sm";

// What the guest answered, under the form's own sections.
export const AnswersReview = ({
  booking,
  form,
}: {
  booking: GuestBooking;
  form: FormItem[];
}) => {
  const { details, sections } = formSections(form);
  const answers = storedAnswers(booking);

  return (
    <div className="flex flex-col gap-4">
      {details.length === 0 ? null : (
        <dl className={LIST_CLASS}>
          <ReviewAnswers answers={answers} questions={details} />
        </dl>
      )}
      {sections.map(({ questions, section }) =>
        questions.length === 0 ? null : (
          <ReviewPart key={section.id} title={section.label}>
            <dl className={LIST_CLASS}>
              <ReviewAnswers answers={answers} questions={questions} />
            </dl>
          </ReviewPart>
        )
      )}
    </div>
  );
};
