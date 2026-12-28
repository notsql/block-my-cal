import { Link } from "@tanstack/react-router";
import { ChevronLeftIcon } from "lucide-react";

import { BACK_LINK_CLASS } from "@/components/back-link-class";

export const NewEventHeader = () => (
  <>
    <div className="flex border-b px-5 py-2 sm:px-8">
      <Link className={BACK_LINK_CLASS} to="/events">
        <ChevronLeftIcon aria-hidden="true" />
        My events
      </Link>
    </div>
    <div className="flex flex-col gap-1 px-5 py-6 sm:px-8 md:pt-8">
      <h1 className="text-2xl font-semibold tracking-tight">Create an event</h1>
      <p className="text-muted-foreground text-pretty">
        Name it and pick the dates. Everything else starts with a sensible
        default, and you can change any of it later.
      </p>
    </div>
  </>
);
