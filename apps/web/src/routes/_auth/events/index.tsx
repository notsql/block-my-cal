import { createFileRoute } from "@tanstack/react-router";

import { PageBackdrop } from "@/components/page-backdrop";
import { loadEarly } from "@/lib/load-early";
import { orpc } from "@/utils/orpc";

import { EventsSheet } from "./-components/events-sheet";

const EventsPage = () => (
  <>
    <PageBackdrop />
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 pt-6 pb-10 sm:px-8 md:pb-6">
      <EventsSheet />
    </main>
  </>
);

export const Route = createFileRoute("/_auth/events/")({
  head: () => ({ meta: [{ title: "My events · notcal" }] }),
  loader: (visit) => {
    loadEarly(visit, orpc.event.list.queryOptions());
  },
  component: EventsPage,
});
