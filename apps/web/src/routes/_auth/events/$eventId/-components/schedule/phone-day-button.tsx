import type { ComponentProps } from "react";

import { GuestDayButton } from "./guest-day-button";

// A calendar day that stays easy to press on the narrowest phones.
export const PhoneDayButton = (
  props: ComponentProps<typeof GuestDayButton>
) => <GuestDayButton {...props} className="aspect-auto h-full min-h-10" />;
