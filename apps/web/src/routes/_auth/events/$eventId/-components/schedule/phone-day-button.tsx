import { CalendarDayButton } from "@bmc/ui/components/calendar";
import type { ComponentProps } from "react";

// A calendar day that stays easy to press on the narrowest phones.
export const PhoneDayButton = (
  props: ComponentProps<typeof CalendarDayButton>
) => <CalendarDayButton {...props} className="aspect-auto h-full min-h-10" />;
