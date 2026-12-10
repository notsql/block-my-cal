import { cn } from "@bmc/ui/lib/utils";

import { LogoMark } from "./logo-mark";

export const Wordmark = ({ className }: { className?: string }) => (
  <span
    className={cn(
      "inline-flex items-center gap-2.5 text-base font-semibold tracking-tight",
      className
    )}
  >
    <LogoMark />
    Block My Cal
  </span>
);
