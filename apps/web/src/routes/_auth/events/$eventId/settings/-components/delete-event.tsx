import { MemberRole } from "@bmc/models/event-member";
import { Button } from "@bmc/ui/components/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@bmc/ui/components/item";
import { useState } from "react";

import { DeleteEventDialog } from "../../-components/delete-event-dialog";
import type { EventDetail } from "../../-components/event-detail";

// Organisers only: the API refuses hosts, so they never see the button.
export const DeleteEvent = ({ event }: { event: EventDetail }) => {
  const [confirming, setConfirming] = useState(false);

  if (event.role !== MemberRole.Organiser) {
    return null;
  }

  const ask = () => {
    setConfirming(true);
  };

  return (
    <section aria-labelledby="danger-heading" className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold" id="danger-heading">
        Delete event
      </h2>
      <Item className="border-destructive/30" variant="outline">
        <ItemContent className="basis-full sm:basis-0">
          <ItemTitle>Delete this event for everyone</ItemTitle>
          <ItemDescription className="line-clamp-none">
            Everyone with a sent meeting still to come is told it is cancelled.
            This cannot be undone.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button onClick={ask} variant="destructive">
            Delete event
          </Button>
        </ItemActions>
      </Item>
      <DeleteEventDialog
        event={event}
        onOpenChange={setConfirming}
        open={confirming}
      />
    </section>
  );
};
