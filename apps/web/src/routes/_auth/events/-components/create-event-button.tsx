import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";

// /events/new arrives with the create-event screen; a plain link until then keeps the type checker honest.
const NEW_EVENT_PATH = "/events/new";

export const CreateEventButton = ({ className }: { className?: string }) => (
  <a
    className={cn(buttonVariants(), "h-10 px-4 text-sm", className)}
    href={NEW_EVENT_PATH}
  >
    Create an event
  </a>
);
