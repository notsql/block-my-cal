import { Input } from "@bmc/ui/components/input";
import { cn } from "@bmc/ui/lib/utils";
import type { ComponentProps } from "react";

// shadcn's time picker: the browser's own time input, without its clock icon.
export const TimeInput = ({
  className,
  ...props
}: Omit<ComponentProps<typeof Input>, "type">) => (
  <Input
    {...props}
    className={cn(
      "bg-background appearance-none tabular-nums [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none",
      className
    )}
    type="time"
  />
);
