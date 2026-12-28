import type { Answers } from "@/components/booking/form-answers";

import type { GuestBooking } from "./guest-booking-types";

// As the guest gave them, even where the form would no longer take them.
export const storedAnswers = ({ answers }: GuestBooking): Answers =>
  Object.fromEntries(answers.map(({ itemId, value }) => [itemId, value]));
