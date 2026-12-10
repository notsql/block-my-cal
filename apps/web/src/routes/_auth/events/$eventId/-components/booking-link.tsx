import { EventAccess } from "@bmc/models/event";
import { Button } from "@bmc/ui/components/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@bmc/ui/components/item";
import { CopyIcon } from "lucide-react";
import { toast } from "sonner";

import type { EventDetail } from "./event-detail";

export const BookingLink = ({ event }: { event: EventDetail }) => {
  if (event.access !== EventAccess.Open) {
    return (
      <Item variant="muted">
        <ItemContent>
          <ItemTitle>Booking links</ItemTitle>
          <ItemDescription>
            Each guest you invite gets their own link by email.
          </ItemDescription>
        </ItemContent>
      </Item>
    );
  }

  const url = new URL(`/book/${event.publicSlug}`, window.location.origin).href;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy the link. Select it and copy it instead.");
    }
  };

  return (
    <Item variant="outline">
      <ItemContent className="min-w-0">
        <ItemTitle>Booking link</ItemTitle>
        <ItemDescription className="truncate select-all">{url}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button onClick={copy} variant="outline">
          <CopyIcon aria-hidden="true" />
          Copy link
        </Button>
      </ItemActions>
    </Item>
  );
};
