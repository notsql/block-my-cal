import type { MakeRouteMatchUnion } from "@tanstack/react-router";

import type { Visit } from "@/lib/load-early";
import { loadEarly } from "@/lib/load-early";
import { orpc } from "@/utils/orpc";

import { loadEvent } from "../events/$eventId/-components/load-event";

// What the opened page's own loaders ask for first. They share these requests, or their answers.
export const loadFirstData = (
  visit: Visit,
  matches: MakeRouteMatchUnion[]
): void => {
  for (const match of matches) {
    if (match.routeId === "/_auth/events/") {
      loadEarly(visit, orpc.event.list.queryOptions());
    }

    if (match.routeId === "/_auth/events/$eventId") {
      const { eventId } = match.params;

      loadEvent(visit.context.queryClient, eventId);
      loadEarly(
        visit,
        orpc.eventMember.list.queryOptions({ input: { eventId } })
      );
    }
  }
};
