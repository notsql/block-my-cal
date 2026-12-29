import type { ComponentType } from "react";

import type { FileRouteTypes } from "@/routeTree.gen";

import { AvailabilityOutline } from "../availability/-components/availability-outline";
import { FormLoading } from "../form/-components/form-loading";
import { ResponsesOutline } from "../responses/-components/responses-outline";
import { ResponseOutline } from "../responses/$guestId/-components/response-outline";
import { SettingsOutline } from "../settings/-components/settings-outline";
import type { EventTab } from "./event-tab-list";

type RouteId = FileRouteTypes["id"];

export interface EventPageOutline {
  Body: ComponentType;
  tab: EventTab;
}

const FORM: EventPageOutline = {
  Body: FormLoading,
  tab: "/events/$eventId/form",
};

const SETTINGS: EventPageOutline = {
  Body: SettingsOutline,
  tab: "/events/$eventId/settings",
};

const SETTINGS_ROUTE: RouteId = "/_auth/events/$eventId/settings";

const OUTLINES: Partial<Record<RouteId, EventPageOutline>> = {
  // An event opens on its form.
  "/_auth/events/$eventId/": FORM,
  "/_auth/events/$eventId/form/": FORM,
  "/_auth/events/$eventId/responses/": {
    Body: ResponsesOutline,
    tab: "/events/$eventId/responses",
  },
  "/_auth/events/$eventId/responses/$guestId/": {
    Body: ResponseOutline,
    tab: "/events/$eventId/responses",
  },
  "/_auth/events/$eventId/availability/": {
    Body: AvailabilityOutline,
    tab: "/events/$eventId/availability",
  },
};

// Undefined for an address that is none of an event's pages.
export const eventPageOutline = (
  routeId: RouteId
): EventPageOutline | undefined => {
  if (routeId.startsWith(SETTINGS_ROUTE)) {
    return SETTINGS;
  }

  return OUTLINES[routeId];
};
