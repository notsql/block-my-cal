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
import type { SettingsTitle } from "./settings-title-class";
import { SETTINGS_TITLE_CLASS } from "./settings-title-class";

interface SettingsPage {
  description: string;
  title: SettingsTitle;
  to:
    | "/events/$eventId/settings/general"
    | "/events/$eventId/settings/interviews"
    | "/events/$eventId/settings/booking"
    | "/events/$eventId/settings/teams"
    | "/events/$eventId/settings/rooms"
    | "/events/$eventId/settings/connectors";
}

const GENERAL: SettingsPage = {
  description: "Name, dates and time zone",
  title: "General",
  to: "/events/$eventId/settings/general",
};

const INTERVIEWS: SettingsPage = {
  description: "Length, format and panels",
  title: "Interviews",
  to: "/events/$eventId/settings/interviews",
};

const BOOKING: SettingsPage = {
  description: "Who can book, and drafting meetings",
  title: "Booking",
  to: "/events/$eventId/settings/booking",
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

const CONNECTORS: SettingsPage = {
  description: "Calendars, spreadsheets and video calls",
  title: "Connectors",
  to: "/events/$eventId/settings/connectors",
};

// Organisers alone set up rooms and connectors.
const pagesFor = (event: EventDetail): SettingsPage[] => {
  if (event.role !== MemberRole.Organiser) {
    return [GENERAL, INTERVIEWS, BOOKING, TEAMS];
  }

  return [GENERAL, INTERVIEWS, BOOKING, TEAMS, ROOMS, CONNECTORS];
};

// The phone's settings: one row per page, each opening it in full.
export const SettingsMenu = ({ event }: { event: EventDetail }) => {
  const pages = pagesFor(event);

  return (
    <section aria-labelledby="settings-heading">
      {/* The tab already names the page, so the heading is left to screen readers. */}
      <h2 className="sr-only" id="settings-heading">
        Settings
      </h2>
      <ul
        aria-label="Settings"
        className="bg-card -mx-5 -mt-6 divide-y border-b sm:-mx-8"
      >
        {pages.map((page) => (
          <li key={page.to}>
            <Item
              className="rounded-none px-5 sm:px-8"
              render={<Link params={{ eventId: event.id }} to={page.to} />}
            >
              <ItemContent>
                <ItemTitle className={SETTINGS_TITLE_CLASS[page.title]}>
                  {page.title}
                </ItemTitle>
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
