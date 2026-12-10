import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";

export const CreateEventButton = ({ className }: { className?: string }) => (
  <Link
    className={cn(buttonVariants(), "h-10 px-4 text-sm", className)}
    to="/events/new"
  >
    Create an event
  </Link>
);
