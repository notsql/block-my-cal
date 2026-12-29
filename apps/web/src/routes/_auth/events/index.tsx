import { createFileRoute } from "@tanstack/react-router";

import { loadEarly } from "@/lib/load-early";
import { orpc } from "@/utils/orpc";

import { EventsOutline } from "./-components/events-outline";
import { EventsSheet } from "./-components/events-sheet";

export const Route = createFileRoute("/_auth/events/")({
  head: () => ({ meta: [{ title: "My events · notcal" }] }),
  loader: (visit) => {
    loadEarly(visit, orpc.event.list.queryOptions());
  },
  pendingComponent: EventsOutline,
  component: EventsSheet,
});
