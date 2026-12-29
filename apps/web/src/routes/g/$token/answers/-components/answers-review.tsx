import type { FormItem } from "@bmc/models/form-item";
import { FormItemKind } from "@bmc/models/form-item";

import { AnswerGroups } from "@/components/booking/answer-groups";
import { toGuestAnswers } from "@/components/booking/form-answers";

import type { GuestBooking } from "../../-components/guest-booking-types";
import { storedAnswers } from "../../-components/stored-answers";

// What the guest answered, laid out as the organisers see it.
export const AnswersReview = ({
  booking,
  form,
}: {
  booking: GuestBooking;
  form: FormItem[];
}) => {
  const questions = form.filter(({ kind }) => kind !== FormItemKind.Section);

  return (
    <div className="text-sm">
      <AnswerGroups
        answers={toGuestAnswers(questions, storedAnswers(booking))}
        form={form}
      />
    </div>
  );
};
