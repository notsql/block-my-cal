import { cn } from "@bmc/ui/lib/utils";
import type { LucideIcon } from "lucide-react";

export const IconLine = ({
  children,
  className,
  icon: Icon,
}: {
  children: string;
  className?: string;
  icon: LucideIcon;
}) => (
  <div
    className={cn(
      "text-foreground flex items-start gap-2.5 text-sm tabular-nums",
      className
    )}
    data-slot="icon-line"
  >
    {/* Level with the first line of text, should it wrap. */}
    <Icon
      aria-hidden="true"
      className="text-muted-foreground mt-0.5 size-4 shrink-0"
    />
    <span className="min-w-0">{children}</span>
  </div>
);
