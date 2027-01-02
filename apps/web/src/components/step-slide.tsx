import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";

import type { SlideFrom } from "./slide-from";

const SLIDES: Record<SlideFrom, string> = {
  end: "slide-in-from-right-6",
  none: "",
  start: "slide-in-from-left-6",
};

// One of several views in the same place, arriving from the side it lies on. Give it a `key`
// that changes with the view, and no `from` for the first one.
export const StepSlide = ({
  children,
  className,
  from,
}: {
  children: ReactNode;
  className?: string;
  from?: SlideFrom;
}) => (
  <div
    className={cn(
      className,
      from && "animate-in fade-in-0 ease-settle duration-300",
      from && SLIDES[from]
    )}
  >
    {children}
  </div>
);
