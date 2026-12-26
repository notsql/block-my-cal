import { EventFormat } from "@bmc/models/event";
import type { LucideIcon } from "lucide-react";
import {
  CalendarIcon,
  ClockIcon,
  GlobeIcon,
  HourglassIcon,
  MapPinIcon,
  UsersIcon,
  VideoIcon,
} from "lucide-react";

import { EventFact } from "./event-fact";

const FORMAT_ICON: Record<EventFormat, LucideIcon> = {
  [EventFormat.Online]: VideoIcon,
  [EventFormat.InPerson]: MapPinIcon,
  [EventFormat.Hybrid]: UsersIcon,
};

export const factIcon = (fact: EventFact, format: EventFormat): LucideIcon =>
  ({
    [EventFact.Dates]: CalendarIcon,
    [EventFact.Length]: ClockIcon,
    [EventFact.Format]: FORMAT_ICON[format],
    [EventFact.TimeZone]: GlobeIcon,
    [EventFact.Deadline]: HourglassIcon,
  })[fact];
