import { buttonVariants } from "@bmc/ui/components/button";
import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";
import type { ComponentProps } from "react";

// The way back from an event. Its props are for a tooltip around it.
export const EventsLink = (props: ComponentProps<"a">) => (
  <Link
    {...props}
    aria-label="My events"
    className={buttonVariants({ size: "icon", variant: "ghost" })}
    to="/events"
  >
    <ArrowLeftIcon aria-hidden="true" />
  </Link>
);
