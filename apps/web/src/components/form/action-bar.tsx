import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";

// A form's buttons, held at the bottom of the screen while the form scrolls behind them.
export const ActionBar = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <div
    className={cn(
      "bg-background/95 sticky bottom-0 -mx-5 flex items-center justify-end gap-3 border-t px-5 py-4 backdrop-blur sm:-mx-8 sm:px-8",
      className
    )}
  >
    {children}
  </div>
);
