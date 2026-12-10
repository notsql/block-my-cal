import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";

export const EventsLink = ({
  variant = "default",
}: {
  variant?: "default" | "ghost";
}) => (
  <Link className={cn(buttonVariants({ variant }), "w-full")} to="/events">
    Go to my events
  </Link>
);
