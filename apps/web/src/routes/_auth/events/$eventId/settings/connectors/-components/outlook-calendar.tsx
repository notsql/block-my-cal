import { ConnectorKind } from "@bmc/models/connector";
import { CalendarClockIcon } from "lucide-react";

import type { EventDetail } from "../../../-components/event-detail";
import { LinkedConnector } from "./linked-connector";

const COPY = {
  notConnected:
    "Put sent meetings on your Outlook calendar and invite everyone on them.",
  connected: "Sent meetings go on that calendar.",
  consequence: "meetings are not reaching its calendar.",
};

const OPEN_LINK = {
  href: "https://outlook.office.com/calendar/",
  label: "Open calendar",
};

export const OutlookCalendar = ({ event }: { event: EventDetail }) => (
  <LinkedConnector
    copy={COPY}
    event={event}
    icon={CalendarClockIcon}
    kind={ConnectorKind.OutlookCalendar}
    openLink={OPEN_LINK}
    returnPath="outlook"
  />
);
