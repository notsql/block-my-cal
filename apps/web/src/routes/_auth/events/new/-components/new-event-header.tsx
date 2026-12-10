import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { ChevronLeftIcon } from "lucide-react";

export const NewEventHeader = () => (
  <div className="mb-10 flex flex-col gap-4">
    <Link
      className={cn(
        buttonVariants({ variant: "ghost", size: "sm" }),
        "text-muted-foreground -ml-2.5 self-start px-2.5"
      )}
      to="/events"
    >
      <ChevronLeftIcon aria-hidden="true" />
      My events
    </Link>
    <div className="flex flex-col gap-2">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Create an event
      </h1>
      <p className="text-muted-foreground text-base text-pretty">
        Name it and pick the dates. Everything else starts with a sensible
        default, and you can change any of it later.
      </p>
    </div>
  </div>
);
