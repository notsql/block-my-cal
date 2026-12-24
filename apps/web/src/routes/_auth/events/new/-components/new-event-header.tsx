import { Link } from "@tanstack/react-router";
import { ChevronLeftIcon } from "lucide-react";

import { BACK_LINK_CLASS } from "@/components/back-link-class";

export const NewEventHeader = () => (
  <div className="mb-10 flex flex-col gap-4">
    <Link className={BACK_LINK_CLASS} to="/events">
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
