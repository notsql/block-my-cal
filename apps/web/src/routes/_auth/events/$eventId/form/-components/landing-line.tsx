import { cn } from "@bmc/ui/lib/utils";

// Where what is being dragged will land.
export const LandingLine = ({ className }: { className?: string }) => (
  <span
    aria-hidden="true"
    className={cn(
      "bg-primary pointer-events-none absolute inset-x-0 bottom-0 z-10 h-0.5",
      className
    )}
  />
);
