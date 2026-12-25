import { cn } from "@bmc/ui/lib/utils";
import type { ComponentProps } from "react";

import type { CalendarComponents } from "./calendar-view";

// The shadcn calendar makes its root anew on every render, which would drop the focus and
// replay the lists' fade. This one stays.
export const CalendarRoot = ({
  className,
  rootRef,
  ...props
}: ComponentProps<NonNullable<CalendarComponents["Root"]>>) => (
  <div
    {...props}
    className={cn(className)}
    data-slot="calendar"
    ref={rootRef}
  />
);
