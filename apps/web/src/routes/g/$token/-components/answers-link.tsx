import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";

import type { PublicEvent } from "@/components/booking/booking-types";
import { counted } from "@/components/booking/counted";
import { hasQuestions, toFormAnswers } from "@/components/booking/form-answers";

import type { GuestBooking } from "./guest-booking-types";
import { storedAnswers } from "./stored-answers";

// The way to the guest's answers, on a page of their own.
export const AnswersLink = ({
  booking,
  event,
  token,
}: {
  booking: GuestBooking;
  event: PublicEvent;
  token: string;
}) => {
  if (!hasQuestions(event.form)) {
    return null;
  }

  const { length } = toFormAnswers(event.form, storedAnswers(booking));

  return (
    <div className="border-t pt-4 first:border-t-0 first:pt-0">
      <Link
        className="focus-visible:ring-ring/50 hover:bg-muted -mx-2 flex min-h-11 items-center justify-between gap-3 rounded-md px-2 outline-none focus-visible:ring-3"
        params={{ token }}
        to="/g/$token/answers"
      >
        <span className="text-base font-semibold">Your answers</span>{" "}
        <span className="text-muted-foreground flex items-center gap-1.5 text-sm tabular-nums">
          {length === 0 ? "No answers" : counted(length, "answer")}
          <ChevronRightIcon aria-hidden="true" className="size-4" />
        </span>
      </Link>
    </div>
  );
};
