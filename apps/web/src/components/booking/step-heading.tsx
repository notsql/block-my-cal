import type { ReactNode } from "react";

// A booking section's heading, numbered so the order of the steps shows at a glance.
export const StepHeading = ({
  children,
  focusable = false,
  id,
  step,
}: {
  children: ReactNode;
  // Taken focus when the guest is sent back to this step.
  focusable?: boolean;
  id: string;
  step: number;
}) => (
  <h2
    className="flex items-center gap-2.5 text-base font-semibold outline-none"
    id={id}
    tabIndex={focusable ? -1 : undefined}
  >
    <span
      aria-hidden="true"
      className="bg-foreground text-background flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums"
    >
      {step}
    </span>
    {children}
  </h2>
);
