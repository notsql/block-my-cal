import type { Calendar } from "@bmc/ui/components/calendar";
import type { ComponentProps } from "react";

import { fromIsoDate } from "@/lib/iso-date";

// The first and last "YYYY-MM-DD" of a span, each "" until it is picked.
export interface DateSpan {
  from: string;
  to: string;
}

// Marks a span's days as the calendar marks a range, while only one day of it is picked at a
// time. A span of one day, or not yet whole, has nothing to shade.
export const spanModifiers = (
  span: DateSpan | undefined
): ComponentProps<typeof Calendar>["modifiers"] => {
  if (span === undefined || span.from === "" || span.to <= span.from) {
    return undefined;
  }

  const from = fromIsoDate(span.from);
  const to = fromIsoDate(span.to);

  return {
    range_end: to,
    range_middle: { after: from, before: to },
    range_start: from,
  };
};
