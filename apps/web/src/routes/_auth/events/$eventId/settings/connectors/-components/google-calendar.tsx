import { ConnectorKind } from "@bmc/models/connector";

import type { EventDetail } from "../../../-components/event-detail";
import { LinkedConnector } from "./linked-connector";

const COPY = {
  notConnected:
    "Put sent meetings on your Google Calendar and invite everyone on them.",
  connected: "Sent meetings go on that calendar.",
  connectedUnnamed:
    "Connected. Sent meetings go on the linked Google Calendar.",
  consequence: "meetings are not reaching its calendar.",
};

// Opens Google Calendar signed in as the linked account, which may not be the browser's first.
const calendarUrl = (email: string | null): string => {
  const url = new URL("https://calendar.google.com/calendar/r");

  if (email !== null) {
    url.searchParams.set("authuser", email);
  }

  return url.toString();
};

const OPEN_LINK = { hrefFor: calendarUrl, label: "Open calendar" };

export const GoogleCalendar = ({ event }: { event: EventDetail }) => (
  <LinkedConnector
    copy={COPY}
    event={event}
    kind={ConnectorKind.GoogleCalendar}
    openLink={OPEN_LINK}
    returnPath="calendar"
  />
);
