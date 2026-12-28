import { Button } from "@bmc/ui/components/button";
import { Link } from "@tanstack/react-router";
import { ChevronLeftIcon } from "lucide-react";
import { useState } from "react";

import { BACK_LINK_CLASS } from "@/components/back-link-class";
import type { PublicEvent } from "@/components/booking/booking-types";
import { StepHeading } from "@/components/booking/step-heading";
import { useFocusRequest } from "@/components/booking/use-focus-request";

import { canChangeAnswers } from "../../-components/booking-steps";
import type { GuestBooking } from "../../-components/guest-booking-types";
import { AnswersReview } from "./answers-review";
import { EditAnswersForm } from "./edit-answers-form";

const HEADING_ID = "answers-heading";
const HEADING = `#${HEADING_ID}`;
const EDIT_ID = "edit-answers";

export const GuestAnswers = ({
  booking,
  event,
  token,
}: {
  booking: GuestBooking;
  event: PublicEvent;
  token: string;
}) => {
  const [editing, setEditing] = useState(false);
  const requestFocus = useFocusRequest(HEADING);
  const canChange = canChangeAnswers(booking.status, event);
  const isEditing = editing && canChange;

  const edit = () => {
    setEditing(true);
    requestFocus(HEADING);
  };
  const close = () => {
    setEditing(false);
    requestFocus(`#${EDIT_ID}`);
  };

  return (
    <section aria-labelledby={HEADING_ID} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        {isEditing ? null : (
          <Link className={BACK_LINK_CLASS} params={{ token }} to="/g/$token">
            <ChevronLeftIcon aria-hidden="true" />
            Back to your booking
          </Link>
        )}
        <div className="flex items-center justify-between gap-3">
          <StepHeading focusable id={HEADING_ID}>
            Your answers
          </StepHeading>
          {canChange && !isEditing ? (
            <Button
              aria-label="Edit answers"
              id={EDIT_ID}
              onClick={edit}
              size="sm"
              variant="outline"
            >
              Edit
            </Button>
          ) : null}
        </div>
      </div>
      {isEditing ? (
        <EditAnswersForm
          booking={booking}
          form={event.form}
          onClose={close}
          token={token}
        />
      ) : (
        <AnswersReview booking={booking} form={event.form} />
      )}
    </section>
  );
};
