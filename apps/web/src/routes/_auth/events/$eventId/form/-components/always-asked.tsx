import { cn } from "@bmc/ui/lib/utils";
import { LockIcon } from "lucide-react";

// Marks a part of the form that organisers cannot change.
export const AlwaysAsked = ({ className }: { className?: string }) => (
  <span
    className={cn(
      "text-muted-foreground flex shrink-0 items-center gap-1",
      className
    )}
  >
    <LockIcon aria-hidden="true" className="size-3" />
    <span>Always asked</span>
  </span>
);
