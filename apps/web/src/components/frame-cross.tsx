import { cn } from "@bmc/ui/lib/utils";

// A small plus marking where a frame rail meets a divider.
export const FrameCross = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    className={cn(
      "stroke-muted-foreground/60 absolute top-0 size-3 -translate-x-1/2 -translate-y-1/2 fill-none",
      className
    )}
    viewBox="0 0 12 12"
  >
    <path d="M6 0v12M0 6h12" />
  </svg>
);
