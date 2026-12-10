import { createFileRoute } from "@tanstack/react-router";

import { EventsBody } from "./-components/events-body";

const EventsPage = () => (
  <main className="mx-auto w-full max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
    <div className="relative flex flex-col gap-8">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        My events
      </h1>
      <EventsBody />
    </div>
  </main>
);

export const Route = createFileRoute("/_auth/events/")({
  head: () => ({ meta: [{ title: "My events · Block My Cal" }] }),
  component: EventsPage,
});
