import { EventFormat } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@bmc/ui/components/item";
import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";

import type { EventDetail } from "../../-components/event-detail";

interface SettingsPage {
  description: string;
  title: string;
  to:
    | "/events/$eventId/settings/general"
    | "/events/$eventId/settings/teams"
    | "/events/$eventId/settings/rooms";
}

const GENERAL: SettingsPage = {
  description: "Name, dates, interviews and booking",
  title: "General",
  to: "/events/$eventId/settings/general",
};

const TEAMS: SettingsPage = {
  description: "The teams guests choose to meet",
  title: "Teams",
  to: "/events/$eventId/settings/teams",
};

const ROOMS: SettingsPage = {
  description: "Where in-person meetings happen",
  title: "Rooms",
  to: "/events/$eventId/settings/rooms",
};

// Rooms matter only when people meet in person, and only organisers set them up.
const usesRooms = (event: EventDetail): boolean =>
  event.format !== EventFormat.Online && event.role === MemberRole.Organiser;

// The phone's settings: one row per page, each opening it in full.
export const SettingsMenu = ({ event }: { event: EventDetail }) => {
  const pages = usesRooms(event) ? [GENERAL, TEAMS, ROOMS] : [GENERAL, TEAMS];

  return (
    <section aria-labelledby="settings-heading">
      {/* The tab already names the page, so the heading is left to screen readers. */}
      <h2 className="sr-only" id="settings-heading">
        Settings
      </h2>
      <ul aria-label="Settings" className="-mx-5 -mt-6 divide-y border-b">
        {pages.map((page) => (
          <li key={page.to}>
            <Item
              className="rounded-none px-5"
              render={<Link params={{ eventId: event.id }} to={page.to} />}
            >
              <ItemContent>
                <ItemTitle>{page.title}</ItemTitle>
                <ItemDescription>{page.description}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <ChevronRightIcon
                  aria-hidden="true"
                  className="text-muted-foreground size-4"
                />
              </ItemActions>
            </Item>
          </li>
        ))}
      </ul>
    </section>
  );
};
