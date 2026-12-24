import { buttonVariants } from "@bmc/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@bmc/ui/components/empty";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";

export const EventNotFound = () => (
  <Empty className="bg-muted/40 rounded-xl border py-16">
    <EmptyHeader>
      <EmptyTitle>
        <h1 className="text-xl font-semibold tracking-tight">
          We couldn't find this event
        </h1>
      </EmptyTitle>
      <EmptyDescription className="text-base">
        It may have been deleted, or you are no longer on its team.
      </EmptyDescription>
    </EmptyHeader>
    <EmptyContent>
      <Link className={cn(buttonVariants({ variant: "outline" }))} to="/events">
        Back to My events
      </Link>
    </EmptyContent>
  </Empty>
);
