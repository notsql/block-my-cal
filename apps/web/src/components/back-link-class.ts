import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";

// The quiet link above a page's title that leads back to its parent.
export const BACK_LINK_CLASS = cn(
  buttonVariants({ size: "sm", variant: "ghost" }),
  "text-muted-foreground -ml-2.5 self-start"
);
