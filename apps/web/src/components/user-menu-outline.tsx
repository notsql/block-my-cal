import { Skeleton } from "@bmc/ui/components/skeleton";
import { cn } from "@bmc/ui/lib/utils";

// Where the account menu goes. Apart from the menu, so that an outline needs none of its code.
export const UserMenuOutline = ({ compact = false }: { compact?: boolean }) => (
  <Skeleton className={cn("h-9 w-28", compact && "max-sm:w-9")} />
);
