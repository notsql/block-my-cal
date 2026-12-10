import { cn } from "@bmc/ui/lib/utils";

// An ink tile holding two slots: one open, one blocked out.
export const LogoMark = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    className={cn("size-6 shrink-0", className)}
    viewBox="0 0 24 24"
  >
    <rect fill="currentColor" height="24" rx="6.5" width="24" />
    <rect
      className="fill-background"
      height="4"
      opacity="0.4"
      rx="1.5"
      width="12"
      x="6"
      y="6"
    />
    <rect
      className="fill-background"
      height="6.5"
      rx="1.75"
      width="12"
      x="6"
      y="11.5"
    />
  </svg>
);
