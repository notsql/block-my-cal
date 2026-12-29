import {
  EventStatusBadge,
  EventStatusText,
} from "@/components/event/event-status-badge";
import UserMenu from "@/components/user-menu";
import { WithTooltip } from "@/components/with-tooltip";

import { CollaboratorsDialog } from "./collaborators/collaborators-dialog";
import { EventBarFrame } from "./event-bar-frame";
import type { EventDetail } from "./event-detail";
import { EventTabs } from "./event-tabs";
import { EventsLink } from "./events-link";
import { ShareDialog } from "./share-dialog";

// The event's own app bar: its name, its tabs in the middle, then who runs it and sharing.
export const EventBar = ({
  event,
  userId,
}: {
  event: EventDetail;
  userId: string;
}) => (
  <EventBarFrame
    actions={
      <>
        <CollaboratorsDialog eventId={event.id} userId={userId} />
        <ShareDialog event={event} />
        <UserMenu compact />
      </>
    }
    back={
      <WithTooltip label="My events">
        <EventsLink />
      </WithTooltip>
    }
    name={
      // On a phone the status sits under the name as a quiet line, so the name keeps the row.
      <div className="flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-2">
        <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">
          {event.name}
        </h1>
        <span className="max-sm:hidden">
          <EventStatusBadge status={event.status} />
        </span>
        <span className="sm:hidden">
          <EventStatusText status={event.status} />
        </span>
      </div>
    }
    tabs={<EventTabs event={event} userId={userId} />}
  />
);
