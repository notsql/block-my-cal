import { buttonVariants } from "@bmc/ui/components/button";
import { PopoverTrigger } from "@bmc/ui/components/popover";
import { cn } from "@bmc/ui/lib/utils";
import { CalendarIcon } from "lucide-react";
import type { Ref } from "react";

import { useFormat } from "@/components/use-format";

// The button that shows a date and opens the calendar of the Popover around it.
export const DateTrigger = ({
  disabled = false,
  id,
  invalid,
  ref,
  value,
}: {
  disabled?: boolean;
  id: string;
  invalid: boolean;
  ref?: Ref<HTMLButtonElement>;
  // "YYYY-MM-DD", or "" when nothing is picked yet.
  value: string;
}) => {
  const { formatDate } = useFormat();

  return (
    <PopoverTrigger
      aria-invalid={invalid}
      className={cn(
        buttonVariants({ variant: "outline" }),
        "w-full justify-start gap-2 font-normal tabular-nums",
        value === "" && "text-muted-foreground"
      )}
      disabled={disabled}
      id={id}
      ref={ref}
    >
      <CalendarIcon aria-hidden="true" className="text-muted-foreground" />
      {value === "" ? "Pick a date" : formatDate(value)}
    </PopoverTrigger>
  );
};
